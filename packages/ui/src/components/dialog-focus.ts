/** What can take the focus back: an element, or a test's stand-in. */
interface Focusable {
  readonly isConnected: boolean;
  matches(selector: string): boolean;
  closest(selector: string): unknown;
  focus(options?: FocusOptions): void;
}

const takesFocus = (node: unknown): node is Focusable =>
  typeof (node as Partial<Focusable> | null)?.focus === 'function';

/** Still on the page and on: not off itself, nor in a button or a set of fields that is. */
const stays = (node: unknown): node is Focusable =>
  takesFocus(node) && node.isConnected && !node.closest(':disabled');

/**
 * What a dialog may open on: a link, a control that is on, an element Tab reaches. Not only what
 * Tab reaches: a control out of the Tab order (`tabindex="-1"`, a segment of `Segmented` not
 * chosen) counts, and every radio of a group, not only the one chosen, as `showModal()` counts
 * them (review of PR 1477).
 */
const FOCUSABLE =
  'a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex]:not([tabindex="-1"])';

/**
 * What a dialog opens on: the field or button it marks (`data-autofocus`), else the first one
 * `showModal()` would focus after its head, whose × comes first in the Tab order (review of PR
 * 1402), as before the × moved there.
 */
export function openingFocus(dialog: ParentNode): HTMLElement | null {
  return (
    dialog.querySelector<HTMLElement>('[data-autofocus]') ??
    [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
      (control) => !control.closest('[data-dialog-head]'),
    ) ??
    null
  );
}

/**
 * Gives the focus back as a dialog goes: to what had it when the dialog opened, without scrolling,
 * since a dialog may have just moved the page on purpose ("Xem tất cả"). Once that has left the
 * page, e.g. a button the save took away, or is off, which takes no focus (a button the save turned
 * off, DR6-186), to the fallback its screen chose, scrolled to when off screen, rather than to the
 * page (DR6-83). With no fallback, or one finding nothing, the focus is left alone.
 *
 * On macOS a click gives a button no focus, so a dialog the mouse opened finds it on no control:
 * the page itself, or a table taking the focus by script around the button. There `pressed`, what
 * that click pressed, tells whether the opener went: Hủy leaves it, and the focus where it was,
 * the page not scrolled; a save that took it away, or turned it off, gives the fallback the focus
 * (T-622, review of PR 1829).
 */
export function focusBack(
  opener: Element | null,
  fallback: (() => Focusable | null) | undefined,
  pressed: Element | null = null,
): void {
  const opened = stays(opener) && !opener.matches(FOCUSABLE) && pressed ? pressed : opener;
  const target = stays(opened) ? null : fallback?.();
  if (target) target.focus();
  else if (stays(opener)) opener.focus({ preventScroll: true });
}
