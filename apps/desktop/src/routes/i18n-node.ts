import { createElement, Fragment, type ReactNode } from 'react';

/**
 * A sentence of `t()` with its `{slot}` filled by `node`, which a string cannot hold: words in bold,
 * a link, a list of them. The sentence is split before anything is put in, so a node or a value
 * holding "{slot}" reads as given; what follows the slot goes through `after`, for a second slot
 * filled in it (review of PR 1475: one split where six were written).
 */
export function withNode(
  text: string,
  slot: string,
  node: ReactNode,
  after: (rest: string) => ReactNode = (rest) => rest,
): ReactNode {
  const [before, rest = ''] = text.split(`{${slot}}`);
  return createElement(Fragment, null, before, node, after(rest));
}
