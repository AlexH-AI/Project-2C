/**
 * Serial save queue behind the `persist(bytes)` port (ADR-0016, spec §5): one write at a time.
 * Every snapshot is the whole file, so snapshots waiting behind a running write collapse into
 * the newest. A failed write or export raises `failed()`; the data stays, and the next save, or
 * `flush()`, writes everything again. Its `status()` is the one store of the save state: the save
 * warning, the close question and the sidebar's indicator read it (mockup settings-data 10d).
 */
import { notify } from './listeners';

export interface PersistQueue {
  persist(bytes: Uint8Array): void;
  /**
   * Records that `error` stopped the export of the newest data (T-670): a failed save until a later
   * snapshot is written, as the older ones miss a change. `flush()` takes one by `exportAgain`.
   */
  exportFailed(error: unknown, exportAgain: () => Uint8Array): void;
  /**
   * Counts `work` as saving until it settles: work that ends by persisting the data it changed (a
   * replace of the data, S2-1). `flush()` waits for it; `idle()` does not, so the work may.
   */
  track(work: Promise<unknown>): void;
  /**
   * Records a write that ran outside the queue (Thiết lập lại từ đầu), updating `status().lastSave`
   * when it is not older than the queue's last save.
   */
  recordSave(save: LastSave): void;
  /** Resolves once no write is running or waiting. */
  idle(): Promise<void>;
  /** True from a failed write or export until a snapshot not older than it is written. */
  failed(): boolean;
  /**
   * Waits for the work tracked, then writes everything still unsaved, retrying the newest snapshot
   * after a failed write. Resolves once it is on disk and no work tracked or write is left, work
   * tracked after the call too (at once when nothing is unsaved); rejects if the write fails.
   */
  flush(): Promise<void>;
  /** The save state now, the same object until something in it changes. */
  status(): SaveStatus;
  /**
   * Called whenever `status()` changes; returns the unsubscribe function. A listener that throws
   * is reported as a bug, and the others are still called.
   */
  subscribe(listener: () => void): () => void;
}

export interface SaveStatus {
  /** A write runs or waits, or work tracked has not settled. */
  readonly saving: boolean;
  /** `PersistQueue.failed()`. */
  readonly failed: boolean;
  /** What the failed write or export threw (`DISK_FULL` of the storage…); else `undefined`. */
  readonly error: unknown;
  /** The last write that succeeded in this session; `undefined` before the first. */
  readonly lastSave: LastSave | undefined;
}

export interface LastSave {
  /** Local time the write finished. */
  readonly at: Date;
  /** Bytes written. */
  readonly size: number;
}

/** @param clock Local time, for `lastSave`. */
export function createPersistQueue(
  write: (bytes: Uint8Array) => Promise<void>,
  clock: () => Date = () => new Date(),
): PersistQueue {
  // `after`: how many exports had failed when it was taken; the change of a later one is not in it.
  let waiting: { readonly bytes: Uint8Array; readonly after: number } | undefined;
  let failedExports = 0;
  // Set while the newest data has no snapshot.
  let exportNewest: (() => Uint8Array) | undefined;
  let running: Promise<void> | undefined;
  // The newest snapshot that failed to write; kept so `flush()` can retry it.
  let lost: Uint8Array | undefined;
  const tracked = new Set<Promise<unknown>>();
  // What the last write came to; `saving` is read off the queue itself.
  let outcome: Omit<SaveStatus, 'saving'> = {
    failed: false,
    error: undefined,
    lastSave: undefined,
  };
  let status: SaveStatus = { saving: false, ...outcome };
  const listeners = new Set<() => void>();

  const changed = () => {
    const next: SaveStatus = { saving: running !== undefined || tracked.size > 0, ...outcome };
    const keys = Object.keys(next) as (keyof SaveStatus)[];
    if (keys.every((key) => Object.is(next[key], status[key]))) return;
    status = next;
    // Never inside the write's `try`: a listener's bug is not a failed save, and must not stop the
    // others or leave the queue stuck (NIT #87).
    notify(listeners, console.error);
  };

  const drain = async () => {
    while (waiting) {
      const { bytes, after } = waiting;
      waiting = undefined;
      try {
        // A write that throws instead of rejecting must still yield here: finishing drain()
        // synchronously would leave `running` pointing at a settled promise, stalling the queue.
        await new Promise<void>((resolve) => resolve(write(bytes)));
        lost = undefined;
        const lastSave = { at: clock(), size: bytes.byteLength };
        outcome =
          after === failedExports
            ? { failed: false, error: undefined, lastSave }
            : { ...outcome, lastSave };
      } catch (error) {
        lost = bytes;
        outcome = { ...outcome, failed: true, error };
      }
      // The queue is empty once the last write ends: one change, saved or failed, not two.
      const last = !waiting;
      if (last) running = undefined;
      changed();
      // A listener told of it that saves starts the next drain, which takes every snapshot from
      // there: this one ends, or two writes would run at once and `flush()` would wait only for
      // the newer drain (DR6-162).
      if (last) return;
    }
  };

  const persist = (bytes: Uint8Array) => {
    waiting = { bytes, after: failedExports };
    exportNewest = undefined;
    if (running) return;
    running = drain();
    changed();
  };
  const exportFailed = (error: unknown, exportAgain: () => Uint8Array) => {
    failedExports++;
    exportNewest = exportAgain;
    outcome = { ...outcome, failed: true, error };
    changed();
  };
  const idle = async () => {
    // A listener told of the last write that saves starts another drain: wait for it too.
    while (running) await running;
  };

  return {
    persist,
    exportFailed,
    track(work) {
      tracked.add(work);
      changed();
      const settled = () => {
        tracked.delete(work);
        changed();
      };
      void work.then(settled, settled);
    },
    recordSave(save) {
      if (outcome.lastSave && save.at.getTime() < outcome.lastSave.at.getTime()) return;
      outcome = { ...outcome, lastSave: { at: save.at, size: save.size } };
      changed();
    },
    idle,
    failed: () => outcome.failed,
    async flush() {
      // Work that ends in a snapshot persists it first, work tracked meanwhile too.
      while (tracked.size > 0) await Promise.allSettled(tracked);
      // A write already running (and anything queued behind it) decides the outcome; only an
      // idle queue holding a failed snapshot writes it again. Data not exported is in none of them.
      if (exportNewest) {
        try {
          persist(exportNewest());
        } catch (error) {
          exportFailed(error, exportNewest);
        }
      } else if (!running && lost) persist(lost);
      // Work tracked while a write runs is waited for too, and what it persists: a replace
      // confirmed after the window's X, before the save it waits for ends (DR6-139, S2-6).
      while (running || tracked.size > 0) await (running ?? Promise.allSettled(tracked));
      if (outcome.failed) throw new Error('SAVE_FAILED');
    },
    status: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
