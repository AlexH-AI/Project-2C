import type { AriaAttributes } from 'react';

/** A button off by `aria-disabled`, `true` or `'true'` as ARIA reads it: it keeps the focus (DR6-154). */
export const offByAria = (value: AriaAttributes['aria-disabled']): boolean =>
  value === true || value === 'true';

/**
 * What a press of a button runs: nothing while it is off, so a screen keeps no guard of its own
 * that a later button may forget (DS-51). Off, a submit button still submits: its form's
 * `onSubmit` runs nothing then, as `ConfirmButton` does.
 */
export const pressWhenOn = <Press>(
  off: boolean,
  onClick: ((press: Press) => void) | undefined,
): ((press: Press) => void) | undefined => (off ? undefined : onClick);
