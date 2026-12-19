import { describe, expect, it } from 'vitest';
import { cssTimeMs } from './css-time';

describe('cssTimeMs', () => {
  it('reads a time of the tokens in ms, as the dev page writes it and as a built page does', () => {
    expect(cssTimeMs('400ms')).toBe(400);
    expect(cssTimeMs('.4s')).toBe(400);
    expect(cssTimeMs('0.4s')).toBe(400);
    expect(cssTimeMs('0s')).toBe(0);
  });

  it('ignores the whitespace getComputedStyle keeps around a custom property', () => {
    expect(cssTimeMs(' .12s ')).toBe(120);
  });

  it('gives 0 for what is no time: a token not set, a number with no unit', () => {
    expect(cssTimeMs('')).toBe(0);
    expect(cssTimeMs('fast')).toBe(0);
    expect(cssTimeMs('400')).toBe(0);
  });
});
