import { describe, expect, it, vi } from 'vitest';
import { createPersistQueue } from '../data/persist-queue';
import {
  askWhileFailed,
  closeAfterSaving,
  loadedAgain,
  pageWindow,
  type CloseChoice,
} from './close-guard';

const bytes = (text: string) => new TextEncoder().encode(text);
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A disk whose writes the test finishes or fails one by one. */
function fakeDisk() {
  const onDisk: string[] = [];
  const pending: { finish: () => void; fail: () => void }[] = [];
  const write = (data: Uint8Array) =>
    new Promise<void>((resolve, reject) => {
      pending.push({
        finish: () => {
          onDisk.push(new TextDecoder().decode(data));
          resolve();
        },
        fail: () => reject(new Error('file locked')),
      });
    });
  return { write, onDisk, next: () => pending.shift()! };
}

/** The window side: records the close and answers the question with the queued choices. */
function fakeWindow(...choices: CloseChoice[]) {
  const events: string[] = [];
  return {
    events,
    port: {
      ask: vi.fn(() => {
        events.push('ask');
        return Promise.resolve(choices.shift()!);
      }),
      close: vi.fn(() => {
        events.push('close');
        return Promise.resolve();
      }),
    },
  };
}

describe('closeAfterSaving', () => {
  it('closes at once when everything is saved', async () => {
    const disk = fakeDisk();
    const win = fakeWindow();

    await closeAfterSaving(createPersistQueue(disk.write), win.port);

    expect(win.events).toEqual(['close']);
  });

  it('closes only after the waiting snapshot is on disk', async () => {
    const disk = fakeDisk();
    const saves = createPersistQueue(disk.write);
    const win = fakeWindow();

    saves.persist(bytes('v1'));
    const closing = closeAfterSaving(saves, win.port);
    await tick();
    expect(win.port.close).not.toHaveBeenCalled();

    disk.next().finish();
    await closing;
    expect(disk.onDisk).toEqual(['v1']);
    expect(win.events).toEqual(['close']);
  });

  it('asks instead of closing when the save fails, and closes after a successful retry', async () => {
    const disk = fakeDisk();
    const saves = createPersistQueue(disk.write);
    const win = fakeWindow('retry');

    saves.persist(bytes('v1'));
    const closing = closeAfterSaving(saves, win.port);
    disk.next().fail();
    await tick();
    await tick();
    expect(win.events).toEqual(['ask']);

    disk.next().finish();
    await closing;
    expect(disk.onDisk).toEqual(['v1']);
    expect(win.events).toEqual(['ask', 'close']);
  });

  it('closes without saving when the user chooses to discard', async () => {
    const disk = fakeDisk();
    const saves = createPersistQueue(disk.write);
    const win = fakeWindow('discard');

    saves.persist(bytes('v1'));
    const closing = closeAfterSaving(saves, win.port);
    disk.next().fail();
    await closing;

    expect(disk.onDisk).toEqual([]);
    expect(win.events).toEqual(['ask', 'close']);
  });

  it('keeps the window open when the question is dismissed unanswered, and asks again next time', async () => {
    const disk = fakeDisk();
    const saves = createPersistQueue(disk.write);
    const win = fakeWindow('stay', 'discard');

    saves.persist(bytes('v1'));
    const first = closeAfterSaving(saves, win.port);
    disk.next().fail();
    await first;
    expect(win.events).toEqual(['ask']);

    const second = closeAfterSaving(saves, win.port);
    disk.next().fail();
    await second;
    expect(disk.onDisk).toEqual([]);
    expect(win.events).toEqual(['ask', 'ask', 'close']);
  });

  it('takes the question away and closes once another save succeeds while it asks; one that fails keeps it (DR6-147)', async () => {
    const disk = fakeDisk();
    const saves = createPersistQueue(disk.write);
    const events: string[] = [];
    const port = {
      ask: () => askWhileFailed(saves, (answer) => events.push(answer ? 'ask' : 'gone')),
      close: () => {
        events.push('close');
        return Promise.resolve();
      },
    };

    saves.persist(bytes('v1'));
    const closing = closeAfterSaving(saves, port);
    disk.next().fail();
    await tick();
    expect(events).toEqual(['ask']);

    // Other saves while it asks, as an AI answer saved: one that fails leaves the question...
    saves.persist(bytes('v2'));
    disk.next().fail();
    await tick();
    expect(events).toEqual(['ask']);
    // ...one that succeeds leaves nothing unsaved: answered "Thử lại", which closes the window.
    saves.persist(bytes('v3'));
    disk.next().finish();
    await closing;
    expect(events).toEqual(['ask', 'gone', 'close']);
    expect(disk.onDisk).toEqual(['v3']);
  });

  it('answers the question the user chose, taking it away, and no save answers it after', async () => {
    const disk = fakeDisk();
    const saves = createPersistQueue(disk.write);
    saves.persist(bytes('v1'));
    disk.next().fail();
    await saves.idle();
    const shown: (((choice: CloseChoice) => void) | null)[] = [];

    const asked = askWhileFailed(saves, (answer) => shown.push(answer));
    shown[0]!('discard');
    expect(await asked).toBe('discard');
    saves.persist(bytes('v2'));
    disk.next().finish();
    await saves.idle();

    expect(shown).toHaveLength(2);
    expect(shown[1]).toBeNull();
  });

  it('never shows the question once a save succeeded before it is asked', async () => {
    const saves = createPersistQueue(fakeDisk().write);
    const shown: unknown[] = [];

    expect(await askWhileFailed(saves, (answer) => shown.push(answer))).toBe('retry');
    expect(shown).toEqual([null]);
  });
});

describe('pageWindow', () => {
  /** Tauri's window: a request closes it when no one listens, or a listener does not prevent it. */
  function tauriWindow() {
    const listeners: ((request: { preventDefault(): void }) => Promise<void>)[] = [];
    return {
      listeners,
      onCloseRequested: (listener: (typeof listeners)[number]) => {
        listeners.push(listener);
        return Promise.resolve(() => {});
      },
      destroy: () => Promise.resolve(),
      setTitle: () => Promise.resolve(),
      async closes() {
        let closes = listeners.length === 0;
        for (const listener of listeners) {
          const preventDefault = vi.fn();
          await listener({ preventDefault });
          closes ||= preventDefault.mock.calls.length === 0;
        }
        return closes;
      },
    };
  }
  const hold = (request: { preventDefault(): void }) => {
    request.preventDefault();
    return Promise.resolve();
  };

  it('lets the window close while nothing answers, asks the answer set, and no more once it is taken back', async () => {
    const win = tauriWindow();
    const page = pageWindow(win);
    page.listen();
    expect(await win.closes()).toBe(true);
    const takeBack = page.answerClose(hold);
    expect(await win.closes()).toBe(false);
    takeBack();
    expect(await win.closes()).toBe(true);
  });

  it('listens once, however often asked, and not before', () => {
    const win = tauriWindow();
    const page = pageWindow(win);
    expect(win.listeners).toHaveLength(0);
    page.answerClose(hold)();
    page.listen();
    page.answerClose(hold);
    page.listen();
    expect(win.listeners).toHaveLength(1);
  });

  it('keeps the answer of the app there now when the one before takes its own back', async () => {
    const win = tauriWindow();
    const page = pageWindow(win);
    const takeBack = page.answerClose(() => Promise.resolve());
    page.answerClose(hold);
    takeBack();
    expect(await win.closes()).toBe(false);
  });
});

describe('loadedAgain', () => {
  it('tells every load but the first of the process, one the page cannot read included', () => {
    expect(loadedAgain([{ type: 'navigate' }])).toBe(false);
    expect(loadedAgain([{ type: 'reload' }])).toBe(true);
    expect(loadedAgain([{ type: 'back_forward' }])).toBe(true);
    expect(loadedAgain([])).toBe(true);
  });
});
