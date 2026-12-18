import { describe, expect, it, vi } from 'vitest';
import { offByAria, pressWhenOn } from './button-press';

// DS-51 (T-621): a `Button` off by `aria-disabled` runs nothing when pressed, by itself, so no
// caller needs a guard of its own that a later one may forget.
describe('offByAria', () => {
  it('reads a button as off for aria-disabled true, as a boolean or as ARIA writes it', () => {
    expect(([true, 'true'] as const).map(offByAria)).toEqual([true, true]);
  });

  it('reads it as on otherwise', () => {
    expect(([false, 'false', undefined] as const).map(offByAria)).toEqual([false, false, false]);
  });
});

describe('pressWhenOn', () => {
  it('runs nothing when the button is pressed while off', () => {
    const onClick = vi.fn();
    pressWhenOn(true, onClick)?.('press');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('runs the click once when the button is pressed while on', () => {
    const onClick = vi.fn();
    pressWhenOn(false, onClick)?.('press');
    expect(onClick).toHaveBeenCalledOnce();
    expect(onClick).toHaveBeenCalledWith('press');
  });

  it('has nothing to run for a button without a click, as a submit button', () => {
    expect(pressWhenOn(false, undefined)).toBeUndefined();
  });
});
