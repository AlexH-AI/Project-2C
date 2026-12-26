/**
 * Each mark's result from one call of `batch` over the marks that have a value (a snapshot day, a
 * counted window), in mark order; a mark without one, after today, gets null. Theo mốc and Xu hướng
 * count every mark in one pass this way, wherever the marks without a value fall.
 */
export function eachMark<T, R>(
  values: readonly (T | null)[],
  batch: (present: readonly T[]) => readonly R[],
): (R | null)[] {
  const results = batch(values.filter((value): value is T => value !== null));
  let next = 0;
  return values.map((value) => (value === null ? null : results[next++]!));
}
