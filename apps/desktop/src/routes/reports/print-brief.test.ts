import { describe, expect, it, vi } from 'vitest';
import { printBrief } from './print-brief';

describe('printBrief', () => {
  it('calls window.print synchronously on web and Windows WebView2', async () => {
    const print = vi.fn();
    await expect(printBrief({ print })).resolves.toEqual({ ok: true });
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('awaits a promise returned by Tauri macOS window.print shim', async () => {
    let settle!: () => void;
    const print = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve;
        }),
    );
    const pending = printBrief({ print });
    expect(print).toHaveBeenCalledTimes(1);
    settle();
    await expect(pending).resolves.toEqual({ ok: true });
  });

  it('reports a synchronous throw from print', async () => {
    const print = vi.fn(() => {
      throw new Error('print blocked');
    });
    await expect(printBrief({ print })).resolves.toEqual({ ok: false, error: 'print blocked' });
  });

  it('reports a rejected promise from Tauri macOS print command', async () => {
    const print = vi.fn(() => Promise.reject(new Error('webview.print not allowed')));
    await expect(printBrief({ print })).resolves.toEqual({
      ok: false,
      error: 'webview.print not allowed',
    });
  });

  it('reports a throw that is not an Error by its text', async () => {
    const print = vi.fn(() => Promise.reject('print cancelled'));
    await expect(printBrief({ print })).resolves.toEqual({ ok: false, error: 'print cancelled' });
  });

  it('prints the window of the page when given none, and fails where there is no window', async () => {
    await expect(printBrief()).resolves.toEqual({ ok: false, error: 'window.print unavailable' });
    const print = vi.fn();
    vi.stubGlobal('window', { print });
    try {
      await expect(printBrief()).resolves.toEqual({ ok: true });
      expect(print).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('falls back with an error when print is unavailable', async () => {
    await expect(printBrief(null)).resolves.toEqual({
      ok: false,
      error: 'window.print unavailable',
    });
    await expect(printBrief({})).resolves.toEqual({
      ok: false,
      error: 'window.print unavailable',
    });
  });
});
