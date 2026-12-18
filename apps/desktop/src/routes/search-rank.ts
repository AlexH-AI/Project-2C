/**
 * How well a name answers the text typed, both read by `searchText` (mockup `#palette`, "Thứ tự"):
 * 3 it starts with the text, 2 a word of it does, 1 it holds it, 0 not at all, nothing typed too.
 * The search of Khách hàng (`customerMatches`) and Tìm RM (`rmMatches`).
 */
export function nameRank(name: string, needle: string): 0 | 1 | 2 | 3 {
  if (needle === '') return 0;
  if (name.startsWith(needle)) return 3;
  if (name.includes(` ${needle}`)) return 2;
  return name.includes(needle) ? 1 : 0;
}
