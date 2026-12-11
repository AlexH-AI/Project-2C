import { searchText } from '@p2c/domain';
import { notify } from '../data/listeners';
// Not `t`: e2e loads this module, which must not reach `@p2c/db`; the dots are alike in each language.
import { vi } from '../i18n/vi';

/**
 * Where this machine keeps whether customer names are masked (mockup app-shell.html `#privacy`,
 * "Có nhớ"): the webview's storage, as the language (ADR-0018 §1), never the database nor a backup.
 */
export const NAME_MASK_KEY = 'p2c.maskNames';

/** The part of the webview's `localStorage` the mask needs. */
export type MaskStorage = Pick<Storage, 'getItem' | 'setItem'>;

// Reached inside `try`: storage can be missing or throw (private mode, blocked site data, Vitest).
const webStorage = (): MaskStorage => window.localStorage;

/** The first letter or digit of a word, where it has one. */
const FIRST = /[\p{L}\p{N}]/u;

/**
 * A customer's name as the mask shows it: the first letter of each word, upper case, with its
 * marks ("Nguyễn Văn Hùng" → "N. V. H.", "ánh" → "Á."); nothing for nothing. Letters written as a
 * base and its marks count as the one letter. A name with no letter or digit ("😀", "???") is the
 * dots, so that a link or a button holding it keeps a name (T-581).
 */
export function maskName(name: string): string {
  const letters = name
    .normalize('NFC')
    .split(/\s+/u)
    .flatMap((word) => word.match(FIRST) ?? [])
    .map((letter) => `${letter.toLocaleUpperCase('vi')}.`)
    .join(' ');
  return letters === '' && name.trim() !== '' ? vi['nameMask.dots'] : letters;
}

/**
 * What a row's button or link says after its name, apart from rows whose name reads alike as search
 * reads it (DR6-184): nothing, or the words of `tells` in order, each for the rows still alike.
 */
export function namesApart<R>(
  rows: readonly R[],
  name: (row: R) => string,
  tells: readonly ((row: R) => string)[],
): (row: R) => string[] {
  const depth = apartDepth(rows, name, tells);
  return (row) => tells.slice(0, depth(row)).map((tell) => tell(row));
}

/** How many of `tells` each row needs (`namesApart`): 0 to `tells.length`. */
export function apartDepth<R>(
  rows: readonly R[],
  name: (row: R) => string,
  tells: readonly ((row: R) => string)[],
): (row: R) => number {
  const depth = new Map<R, number>();
  let key = (row: R) => searchText(name(row));
  let left = rows;
  for (let level = 0; left.length > 0; level += 1) {
    const keys = new Map(left.map((row) => [row, key(row)]));
    const count = new Map<string, number>();
    for (const k of keys.values()) count.set(k, (count.get(k) ?? 0) + 1);
    const alike = left.filter((row) => count.get(keys.get(row)!)! > 1);
    for (const row of left) depth.set(row, level);
    const tell = tells[level];
    if (!tell) break;
    key = (row) => JSON.stringify([keys.get(row), tell(row)]);
    left = alike;
  }
  return (row) => depth.get(row) ?? 0;
}

/** Whether names are masked, for the run of the app; every screen listens to it. */
export interface NameMask {
  masked(): boolean;
  /** Masks or shows names at once, and stores it for the next run. */
  set(on: boolean): void;
  subscribe(listener: () => void): () => void;
}

/**
 * The mask, starting as this machine stored it. Storage that throws leaves names shown at first,
 * and a change kept for this run only.
 */
export function createNameMask(storage: () => MaskStorage = webStorage): NameMask {
  let on = false;
  try {
    on = storage().getItem(NAME_MASK_KEY) === 'on';
  } catch {
    // Shown: the app opens either way.
  }
  const listeners = new Set<() => void>();
  return {
    masked: () => on,
    set(next) {
      if (next === on) return;
      on = next;
      try {
        storage().setItem(NAME_MASK_KEY, next ? 'on' : 'off');
      } catch {
        // Masked or shown for this run all the same.
      }
      notify(listeners, console.error);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/**
 * The mask of this run of the app (VA6a): one for every screen, as this machine stored it. Code out
 * of React (the "Hoàn tác" of a toast, VA6b) reads it as it runs.
 */
export const nameMask = createNameMask();
