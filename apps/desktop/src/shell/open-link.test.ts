import { describe, expect, it } from 'vitest';
import { openedLink, pickOpened } from './open-link';

// NEON-1829-7 (T-619): "Mở" finds again the link it opened, among the links to one page, by the
// keys they carry (`data-open-key`) in the order of the screen.
describe('openedLink, pickOpened', () => {
  // A customer's two lịch a and b, each a card of the week and a row of the list of an RM.
  const before = ['a', 'b', 'a', 'b'];

  it('finds the link of its key at its place among them, after a link came before it', () => {
    // Lịch z, booked on the profile, comes first as a card and as a row.
    const after = ['z', 'a', 'b', 'z', 'a', 'b'];
    expect(pickOpened(after, openedLink(before, 3))).toBe(5);
    expect(pickOpened(after, openedLink(before, 1))).toBe(2);
    expect(openedLink(before, 3)).toEqual({ key: 'b', nth: 1, at: 3 });
  });

  it('else the first link of its key', () => {
    expect(pickOpened(['a', 'b'], openedLink(before, 3))).toBe(1);
  });

  it('else the link at its place, or the first: a key gone, or none', () => {
    expect(pickOpened(['a', 'c', 'a'], openedLink(before, 1))).toBe(1);
    expect(pickOpened(['a'], openedLink(before, 1))).toBe(0);
    expect(openedLink([undefined, undefined], 1)).toEqual({ key: undefined, nth: 0, at: 1 });
    expect(pickOpened([undefined, undefined], openedLink([undefined, undefined], 1))).toBe(1);
    expect(pickOpened([undefined, undefined], undefined)).toBe(0);
    expect(pickOpened([], openedLink(before, 1))).toBe(-1);
  });
});
