import type { AiAnalysisView, KycVersionRecord } from '@p2c/db';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppData } from '../../data/app-data';
import { AppDataContext } from '../../data/AppDataContext';
import { setDataCurrency } from '../../i18n/language';
import { nameMask } from '../../shell/name-mask';
import { issueLine, type AiPanelWeb } from './ai-panel-view';
import { RejectedReportDialog } from './KycHistory';
import { KycWebSession } from './KycWebSession';

afterEach(() => {
  nameMask.set(false);
  setDataCurrency('VND', 'vi');
});

const nothing = () => {};
const issueOf = (detail: string) =>
  ({ code: 'V6', path: 'nextBestActions[0].text', detail }) as const;

/** The red frame of a ChatGPT web session (mockup 4g) whose first paste had this issue. */
const frame = (detail: string) => {
  const web = {
    session: { input: { mode: 'discovery' }, language: 'vi' },
    takenAt: new Date(2026, 8, 15),
    manual: null,
    retry: { issues: [issueLine(issueOf(detail), false)], message: detail },
  } as unknown as AiPanelWeb;
  return (
    <AppDataContext.Provider value={{} as AppData}>
      <KycWebSession web={web} onChange={nothing} onChecked={nothing} />
    </AppDataContext.Provider>
  );
};

/** The report of an analysis rejected for this issue (mockup 2k). */
const report = (detail: string) => {
  const row = {
    kycVersionId: 'v1',
    provider: 'CHATGPT_WEB',
    createdAt: new Date(2026, 8, 15),
    validator: [{ attempt: 1, errors: [issueOf(detail)] }],
  } as unknown as AiAnalysisView;
  const versions = [{ id: 'v1', seq: 1 }] as KycVersionRecord[];
  return <RejectedReportDialog row={row} analyses={[row]} versions={versions} onClose={nothing} />;
};

// DR6-218 (VA6a): the words of the AI in a reason may name a customer.
describe.each([
  ['the red frame of the ChatGPT web session', frame],
  ['the report of a rejected analysis', report],
])('%s', (_, drawn) => {
  it.each([
    ['vi', 'có', 'Luật (chị Trần Thu Hà hỏi) B', 'đã ẩn'],
    ['en', 'contains', 'Brief Jane Morgan on the Insurance Act', 'hidden'],
  ] as const)('in %s, names masked: hides what a reason quotes', (language, has, said, hidden) => {
    setDataCurrency('VND', language);
    const html = () => renderToStaticMarkup(drawn(`${has} "${said}"`));
    const reason = (words: string) =>
      `<li>V6 · Next Best Actions #1: ${has} &quot;${words}&quot;</li>`;
    expect(html()).toContain(reason(said));
    nameMask.set(true);
    const dots = `<span aria-hidden="true">•••</span><span class="sr-only">${hidden}</span>`;
    expect(html()).toContain(reason(dots));
    expect(html()).not.toContain(said);
  });
});
