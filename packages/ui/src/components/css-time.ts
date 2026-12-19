/**
 * A time of the tokens (`--t-*`), as `getComputedStyle` reads it, in ms: `400ms` as the dev page
 * writes it, `.4s` as a built page does. 0 for what is no time (a token not set).
 */
export function cssTimeMs(time: string): number {
  const [, amount, unit] = /^\s*([\d.]+)(ms|s)\s*$/.exec(time) ?? [];
  const value = Number(amount);
  if (!unit || !Number.isFinite(value)) return 0;
  return unit === 'ms' ? value : value * 1_000;
}
