import { describe, expect, it, vi } from 'vitest';
import { focusBack, openingFocus } from './dialog-focus';

/** A control's stand-in, in the head of the dialog (its ×) or after it. */
const control = (inHead: boolean) => ({
  closest: (selector: string) => (inHead && selector === '[data-dialog-head]' ? {} : null),
});
/** A dialog's stand-in: what it marks to focus, and the controls `showModal()` may focus, in order. */
const dialogOf = (marked: unknown, focusable: unknown[]) =>
  ({
    querySelector: (selector: string) => (selector === '[data-autofocus]' ? marked : null),
    querySelectorAll: () => focusable,
  }) as unknown as ParentNode;

// Review of PR 1402: the × heads the dialog, first in the Tab order, yet a dialog opens on a field or a button.
describe('openingFocus', () => {
  it('opens on what the dialog marks', () => {
    const marked = control(false);
    expect(openingFocus(dialogOf(marked, [control(true), control(false)]))).toBe(marked);
  });

  it('opens on the first control after the head, not on its ×', () => {
    const first = control(false);
    expect(openingFocus(dialogOf(null, [control(true), first, control(false)]))).toBe(first);
  });

  it('finds nothing when the × is all there is', () => {
    expect(openingFocus(dialogOf(null, [control(true)]))).toBeNull();
  });
});

/**
 * An element's stand-in: on the page or not, off (itself or what holds it) or not, a control or
 * not (the page, a table taking the focus by script), and what focusing it was asked.
 */
const element = (isConnected: boolean, { disabled = false, control = true } = {}) => ({
  isConnected,
  matches: (selector: string) => selector !== ':disabled' && control,
  closest: (selector: string) => (selector === ':disabled' && disabled ? {} : null),
  focus: vi.fn(),
});
const asElement = (node: ReturnType<typeof element>) => node as unknown as Element;

describe('focusBack', () => {
  it('gives the focus back to the opener still on the page, without scrolling', () => {
    const opener = element(true);
    const fallback = vi.fn(() => element(true));
    focusBack(asElement(opener), fallback);
    expect(opener.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(fallback).not.toHaveBeenCalled();
  });

  // DR6-83: the save took the opener away; the screen's fallback, not the page, gets the focus.
  it('gives it to the fallback once the opener has left the page, brought into view', () => {
    const opener = element(false);
    const target = element(true);
    focusBack(asElement(opener), () => target as unknown as HTMLElement);
    expect(opener.focus).not.toHaveBeenCalled();
    expect(target.focus).toHaveBeenCalledWith();
  });

  // DR6-186 (T-584): the save turned the opener off, as Xóa vĩnh viễn once every record left is kept.
  it('gives it to the fallback once the opener is off', () => {
    const opener = element(true, { disabled: true });
    const target = element(true);
    focusBack(asElement(opener), () => target as unknown as HTMLElement);
    expect(opener.focus).not.toHaveBeenCalled();
    expect(target.focus).toHaveBeenCalledWith();
  });

  it('counts an opener that takes no focus as gone', () => {
    const target = element(true);
    focusBack(null, () => target as unknown as HTMLElement);
    focusBack({ isConnected: true } as Element, () => target as unknown as HTMLElement);
    expect(target.focus).toHaveBeenCalledTimes(2);
  });

  it('leaves the focus alone without a fallback, or one with nothing on the page', () => {
    const opener = element(false);
    expect(() => focusBack(asElement(opener), undefined)).not.toThrow();
    expect(() => focusBack(asElement(opener), () => null)).not.toThrow();
    expect(opener.focus).not.toHaveBeenCalled();
  });

  // T-622 (review of PR 1829): on macOS a click gives a button no focus, so a dialog opened by the
  // mouse opens on the page itself, or on a table that takes the focus by script around the button.
  // That is no opener: the fallback takes the focus once the work is done (the form sent), the
  // button still there or not.
  it('gives it to the fallback once the work is done, the opener no control', () => {
    for (const pressed of [element(true), null]) {
      const opener = element(true, { control: false });
      const target = element(true);
      focusBack(
        asElement(opener),
        () => target as unknown as HTMLElement,
        pressed && asElement(pressed),
        true,
      );
      expect(opener.focus).not.toHaveBeenCalled();
      expect(target.focus).toHaveBeenCalledWith();
    }
  });

  // Xóa key deletes without sending the form, and takes its opener away.
  it('gives it to the fallback once what the click pressed went, the opener no control', () => {
    for (const pressed of [element(false), element(true, { disabled: true })]) {
      const opener = element(true, { control: false });
      const target = element(true);
      focusBack(asElement(opener), () => target as unknown as HTMLElement, asElement(pressed));
      expect(opener.focus).not.toHaveBeenCalled();
      expect(target.focus).toHaveBeenCalledWith();
    }
  });

  // Hủy, Escape, ×: nothing sent, what the click pressed stays; the page keeps the focus, nothing
  // scrolls.
  it('gives it back to an opener that is no control on Hủy, what the click pressed there still', () => {
    const opener = element(true, { control: false });
    const fallback = vi.fn(() => element(true));
    focusBack(asElement(opener), fallback, asElement(element(true)));
    expect(opener.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(fallback).not.toHaveBeenCalled();
  });

  it('heeds no click, nor the work done, once a control had the focus', () => {
    const opener = element(true);
    const fallback = vi.fn(() => element(true));
    focusBack(asElement(opener), fallback, asElement(element(false)), true);
    expect(opener.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(fallback).not.toHaveBeenCalled();
  });

  it('gives it back to an opener that is no control when the fallback finds nothing', () => {
    const opener = element(true, { control: false });
    focusBack(asElement(opener), () => null, asElement(element(false)));
    focusBack(asElement(opener), undefined, null, true);
    expect(opener.focus).toHaveBeenNthCalledWith(2, { preventScroll: true });
  });
});
