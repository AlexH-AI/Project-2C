import { notify } from '../data/listeners';
import { fillSlots, type MessageParams } from '../i18n';

/** How long a toast stays before it leaves by itself (ADR-0013, appendix 14/11/2026, point 4). */
export const TOAST_MS = 4_200;

/** Words of the line of a toast as written, or `strong`, in bold: a figure (mockup `<b class="num">`). */
export type ToastPart = string | { readonly strong: string };

/**
 * A toast (mockup components.html 08): one line saying what just happened, with one button at
 * most, its `text` written as one string or in parts, some in bold. `detail` is a few lighter words
 * after the text ("· Thứ Hai 28/09/2026 14:00"). An `error` stays until it is closed; any other
 * leaves after `TOAST_MS`.
 */
export interface ToastSpec {
  readonly text: string | readonly ToastPart[];
  readonly detail?: string;
  readonly tone?: 'done' | 'info' | 'error';
  readonly action?: { readonly label: string; readonly run: () => void };
}

/**
 * The words `text` of `t()` as the line of a toast, its `{slot}` in bold as `strong`, its other slots
 * filled from `params`. Split before anything is put in, so a value holding "{slot}" reads as given
 * (as `withNode`), and all after the first `{slot}` is kept.
 */
export function boldSlot(
  text: string,
  slot: string,
  strong: string,
  params: MessageParams,
): ToastPart[] {
  const mark = `{${slot}}`;
  const at = text.indexOf(mark);
  if (at < 0) return [fillSlots(text, params)];
  return [
    fillSlots(text.slice(0, at), params),
    { strong },
    fillSlots(text.slice(at + mark.length), params),
  ];
}

/** What a screen shows a toast through (`useToast`). */
export interface Toaster {
  show(toast: ToastSpec): void;
}

/** The toast of the window: one at a time, a new one taking the place of the one shown. */
export interface ToastQueue extends Toaster {
  current(): ToastSpec | null;
  /** Runs the action of the toast shown, then closes that toast: not one the action showed. */
  act(): void;
  dismiss(): void;
  /**
   * While the pointer is over the toast or the focus in it, it stays; once neither is, it has
   * `TOAST_MS` again. A new toast has its own clock.
   */
  hold(by: 'pointer' | 'focus', on: boolean): void;
  /** Called as the toast changes, before anything renders it; returns how to leave. */
  subscribe(listener: () => void): () => void;
}

export function createToastQueue(): ToastQueue {
  const listeners = new Set<() => void>();
  let shown: ToastSpec | null = null;
  let leaving: ReturnType<typeof setTimeout> | undefined;
  const held = new Set<string>();

  const leaveLater = () => {
    clearTimeout(leaving);
    leaving = undefined;
    if (shown && shown.tone !== 'error' && held.size === 0) {
      leaving = setTimeout(() => set(null), TOAST_MS);
    }
  };

  const set = (toast: ToastSpec | null) => {
    if (shown === toast) return;
    shown = toast;
    held.clear();
    leaveLater();
    // A listener's bug must not keep the toast from changing, nor the others from hearing of it.
    notify(listeners, console.error);
  };

  return {
    show: (toast) => set({ ...toast }),
    current: () => shown,
    act() {
      const toast = shown;
      if (!toast?.action) return;
      toast.action.run();
      if (shown === toast) set(null);
    },
    dismiss: () => set(null),
    hold(by, on) {
      if (held.has(by) === on) return;
      if (on) held.add(by);
      else held.delete(by);
      leaveLater();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
