import { describe, expect, it } from 'vitest';
import { nameRank } from './search-rank';

// The order of the list under a search field (mockup `#palette`, "Thứ tự"), the search of Khách
// hàng and Tìm RM alike (review of PR 1489, T-583). Both texts as `searchText` reads them.
describe('nameRank', () => {
  it('ranks a name starting with the text first, then a word of it, then a part of it', () => {
    expect(nameRank('nguyen van hung', 'nguyen')).toBe(3);
    expect(nameRank('nguyen van hung', 'van h')).toBe(2);
    expect(nameRank('nguyen van hung', 'hung')).toBe(2);
    expect(nameRank('nguyen van hung', 'uyen')).toBe(1);
    expect(nameRank('nguyen van hung', 'an hu')).toBe(1);
  });

  it('gives 0 to a name without the text', () => {
    expect(nameRank('nguyen van hung', 'tran')).toBe(0);
    expect(nameRank('nguyen van hung', 'hung nguyen')).toBe(0);
  });

  // Every name starts with the empty text: nothing typed finds no one, not everyone first (T-624).
  it('gives 0 when nothing is typed', () => {
    expect(nameRank('nguyen van hung', '')).toBe(0);
    expect(nameRank('', '')).toBe(0);
  });
});
