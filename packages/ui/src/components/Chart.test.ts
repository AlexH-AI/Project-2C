import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW_LATE_MS, afterPaint } from './Chart';

// No DOM here: `window` is the global object, and a frame is painted when the test says so.
const frames = new Map<number, () => void>();
const paint = () => {
  const waiting = [...frames.values()];
  frames.clear();
  for (const frame of waiting) frame();
};

beforeEach(() => {
  frames.clear();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('requestAnimationFrame', (frame: () => void) => {
    frames.set(frames.size + 1, frame);
    return frames.size;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('afterPaint', () => {
  it('runs after the next frame, not in it, and once only', () => {
    const run = vi.fn();
    afterPaint(run);

    vi.advanceTimersByTime(DRAW_LATE_MS - 1);
    expect(run).not.toHaveBeenCalled();
    // The frame itself only sets a timer: the run comes once the frame is painted.
    paint();
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(0);
    expect(run).toHaveBeenCalledTimes(1);
    // The late timer finds it done.
    vi.advanceTimersByTime(DRAW_LATE_MS);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs after DRAW_LATE_MS at the latest, when no frame is painted', () => {
    const run = vi.fn();
    afterPaint(run);

    vi.advanceTimersByTime(DRAW_LATE_MS - 1);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
    // A frame painted late runs nothing more.
    paint();
    vi.advanceTimersByTime(DRAW_LATE_MS);
    expect(run).toHaveBeenCalledTimes(1);
  });

  // A run leaves nothing of the other way waiting (review notes, T-588): no frame, no timer.
  it('leaves nothing waiting once it has run, after the frame or late', () => {
    afterPaint(vi.fn());
    paint();
    vi.advanceTimersByTime(0);
    expect(vi.getTimerCount()).toBe(0);

    afterPaint(vi.fn());
    vi.advanceTimersByTime(DRAW_LATE_MS);
    expect(frames.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is called off by the function it returns: before the frame, and between the frame and its timer', () => {
    const run = vi.fn();
    afterPaint(run)();
    paint();
    vi.advanceTimersByTime(DRAW_LATE_MS);

    const cancel = afterPaint(run);
    paint();
    cancel();
    vi.advanceTimersByTime(DRAW_LATE_MS);
    expect(run).not.toHaveBeenCalled();
  });
});
