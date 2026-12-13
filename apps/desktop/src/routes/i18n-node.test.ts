import type { ReactElement, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { withNode } from './i18n-node';

/** What the node holds, in order: the words before the slot, what fills it, the words after. */
const parts = (node: ReactNode) =>
  (node as ReactElement<{ children: readonly ReactNode[] }>).props.children;

// Review of PR 1475: one split of a sentence at its slot, where six were written.
describe('withNode', () => {
  it('fills the slot of the sentence with the node', () => {
    expect(parts(withNode('Gõ {word} để xác nhận', 'word', 'NẠP LẠI'))).toEqual([
      'Gõ ',
      'NẠP LẠI',
      ' để xác nhận',
    ]);
  });

  it('puts the node after a sentence with no such slot', () => {
    expect(parts(withNode('Bằng chứng: {value}', 'fields', 'F1'))).toEqual([
      'Bằng chứng: {value}',
      'F1',
      '',
    ]);
  });

  it('splits before anything is put in, the rest through `after`', () => {
    const node = withNode('AI đề xuất: {field}: {value}', 'field', '{field}', (rest) =>
      rest.replace('{value}', 'Kỹ sư'),
    );
    expect(parts(node)).toEqual(['AI đề xuất: ', '{field}', ': Kỹ sư']);
  });
});
