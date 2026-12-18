/**
 * Which link of "Mở" opened a page from a screen, among the links to that page in the order of the
 * screen, by the keys they carry (`data-open-key`: a lịch, a policy): its key, its place among the
 * links of that key, and among all of them. A customer may have two cards in a week (T-584), a lịch
 * a card and a row; one booked on the profile moves those after it (NEON-1829-7).
 */
export interface OpenedLink {
  readonly key: string | undefined;
  readonly nth: number;
  readonly at: number;
}

/** The link at `at` among links of `keys`, as `pickOpened` finds it again. */
export function openedLink(keys: readonly (string | undefined)[], at: number): OpenedLink {
  const key = keys[at];
  return {
    key,
    nth: key === undefined ? 0 : keys.slice(0, at).filter((k) => k === key).length,
    at,
  };
}

/**
 * The place among `keys` of the link `opened` names, which the focus goes back to and the page
 * shrinks back to: of its key, at its place among them, else the first of its key; else the one at
 * its place, else the first; -1 for none.
 */
export function pickOpened(
  keys: readonly (string | undefined)[],
  opened: OpenedLink | undefined,
): number {
  const { key, nth, at } = opened ?? { key: undefined, nth: 0, at: 0 };
  const same = keys.flatMap((one, i) => (key !== undefined && one === key ? [i] : []));
  if (same.length > 0) return same[nth] ?? same[0]!;
  return at >= 0 && at < keys.length ? at : keys.length > 0 ? 0 : -1;
}
