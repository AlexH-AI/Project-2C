import { describe, expect, it } from 'vitest';
import { eachMark } from './each-mark';

describe('eachMark', () => {
  it('runs the batch once over the marks that have a value, wherever the others are', () => {
    const batches: number[][] = [];
    const results = eachMark([1, null, 3, null, 5], (values) => {
      batches.push([...values]);
      return values.map((value) => value * 10);
    });

    expect(results).toEqual([10, null, 30, null, 50]);
    expect(batches).toEqual([[1, 3, 5]]);
  });

  it('gives every mark null when none has a value, as before the period starts', () => {
    expect(eachMark([null, null], (values) => values.map(String))).toEqual([null, null]);
  });
});
