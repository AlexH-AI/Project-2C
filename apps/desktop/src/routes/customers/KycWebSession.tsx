import { isBlankWebAnswer, MAX_AI_RAW_OUTPUT } from '@p2c/ai';
import { Button, TextField } from '@p2c/ui';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { saveChatGptAnswer, type WebAnswerOutcome } from '../../data/ai-analysis';
import { useAppData } from '../../data/AppDataContext';
import { t } from '../../i18n';
import { ReadDots, useNameMask } from '../../shell/NameMask';
import { ALERT } from '../classes';
import { withNode } from '../i18n-node';
import {
  shownIssue,
  webAfter,
  webChip,
  webFailure,
  type AiPanelIssue,
  type AiPanelWeb,
} from './ai-panel-view';

const ROW = 'flex flex-wrap items-center gap-2';

const ISSUE_TEXT = {
  /** In a list (mockups 2k, 4g): "V3 · Behavioral Hypotheses #1: có …". */
  list: { place: 'aiPanel.issue', whole: 'aiPanel.issueWhole' },
  /** The reason of mockup 2i: "Behavioral Hypotheses #1 có … (V3)". */
  reason: { place: 'aiPanel.rejectedReason', whole: 'aiPanel.rejectedReasonWhole' },
} as const;

/** An issue in words; while customer names are masked, those of the AI as dots read "đã ẩn". */
export function IssueText({ issue, as }: { issue: AiPanelIssue; as: keyof typeof ISSUE_TEXT }) {
  const { masked } = useNameMask();
  return <ReadDots text={issueText(shownIssue(issue, masked), as)} />;
}

function issueText(issue: AiPanelIssue, as: keyof typeof ISSUE_TEXT): string {
  const keys = ISSUE_TEXT[as];
  const value = issue.detail ?? t('aiPanel.issueNoJson');
  return issue.place
    ? t(keys.place, { code: issue.code, where: placeText(issue.place), value })
    : t(keys.whole, { code: issue.code, value });
}

function placeText(place: NonNullable<AiPanelIssue['place']>): string {
  const { key, number } = place;
  const name =
    key === 'personalityNotes'
      ? t('aiPanel.place.personalityNotes')
      : key === 'needs' || key === 'painPoints' || key === 'themes'
        ? t(`aiPanel.group.${key}`)
        : t(`aiPanel.section.${key}`);
  return number === null ? name : t('aiPanel.issuePlace', { name, n: number });
}

/**
 * Mockups 4e–4h: the session waiting for the answer pasted back. Hủy, or leaving the profile, ends
 * it with nothing saved; Kiểm tra và lưu checks the paste and, once over, saves the row.
 */
export function KycWebSession({
  web,
  onChange,
  onChecked,
}: {
  web: AiPanelWeb;
  /** The session as it goes on; null once it is over (saved, discarded or Hủy). */
  onChange: Dispatch<SetStateAction<AiPanelWeb | null>>;
  /** How each Kiểm tra và lưu ended, so the panel can say a row was saved (DR5-33). */
  onChecked: (outcome: WebAnswerOutcome) => void;
}) {
  const app = useAppData();
  const [pasted, setPasted] = useState('');
  const chip = webChip(web);
  const failure = webFailure(web);
  const second = web.retry !== null;
  // A paste refused at the box is said on the box (its description): the focus goes there, so a
  // screen reader reads it at each Kiểm tra và lưu (R2-06).
  const box = useRef<HTMLDivElement>(null);
  const [refusals, setRefusals] = useState(0);
  useEffect(() => {
    if (refusals > 0) box.current?.querySelector('textarea')?.focus();
  }, [refusals]);

  // A slow clipboard or browser answers for the session it was asked for, never a later one
  // (review of PR 459).
  const update = (change: Partial<AiPanelWeb>) =>
    onChange((now) => (now && now.session === web.session ? { ...now, ...change } : now));
  const copy = async (text: string) => {
    const copied = await app.ai.web.copy(text);
    update({ manual: copied ? null : text });
  };
  const reopen = async () => {
    const opened = await app.ai.web.openChatGpt();
    update({ openFailed: !opened });
  };
  const blank = isBlankWebAnswer(pasted);
  const check = () => {
    const outcome = saveChatGptAnswer(app, web, pasted);
    onChecked(outcome);
    const next = webAfter(web, outcome);
    // A new attempt starts on an empty box; a paste refused at the box stays to be fixed.
    if (next?.session !== web.session) setPasted('');
    onChange(next);
    if (next?.refused) setRefusals((count) => count + 1);
  };

  return (
    <div className="flex flex-col gap-2.5 text-sm">
      {web.retry ? (
        <>
          <div role="alert" className={`${ALERT} border-danger`}>
            <b>{t('aiPanel.web.retryTitle')}</b>
            <ul className="m-0 mt-1.5 pl-5">
              {web.retry.issues.map((issue, index) => (
                <li key={index}>
                  <IssueText issue={issue} as="list" />
                </li>
              ))}
            </ul>
          </div>
          <div className={ROW}>
            <Button variant="primary" onClick={() => void copy(web.retry!.message)}>
              {t('aiPanel.web.copyFix')}
            </Button>
            {/* "cùng cuộc chat" in bold, as mockup 4g shows it. */}
            <span className="text-xs text-fg-2">
              {withNode(t('aiPanel.web.copyFixHelp'), 'where', <b>{t('aiPanel.web.sameChat')}</b>)}
            </span>
          </div>
        </>
      ) : (
        <div role="status" className={`${ALERT} border-border-strong`}>
          {/* A failed copy or browser says so below instead (mockups 4c, 4f). */}
          {web.manual === null && !web.openFailed && (
            <p className="m-0 mb-1.5">
              <b>{t('aiPanel.web.readyTitle')}</b>
              {t('aiPanel.web.ready')}
            </p>
          )}
          <p className={`${ROW} m-0`}>
            <span className="rounded-control-sm bg-surface-2 px-2 py-0.5 text-xs text-fg-2 tabular-nums">
              {t('aiPanel.web.chip', { version: chip.version, label: chip.prompt, when: chip.at })}
            </span>
            <span className="text-xs text-fg-3">{t('aiPanel.web.attempt', { n: 1 })}</span>
          </p>
        </div>
      )}
      {web.openFailed && web.manual === null && (
        <p role="alert" className={`${ALERT} border-warn`}>
          {t('aiPanel.web.openFailed')}
        </p>
      )}
      {web.manual !== null && (
        <>
          <p role="alert" className={`${ALERT} border-warn`}>
            {t(web.openFailed ? 'aiPanel.web.bothFailed' : 'aiPanel.web.copyFailed')}
          </p>
          <textarea
            readOnly
            aria-label={t('aiPanel.web.manual')}
            value={web.manual}
            rows={4}
            className="rounded-control border border-border-control bg-surface-0 px-2 py-1.5 font-mono text-xs text-fg-2"
          />
        </>
      )}
      {failure && (
        <p
          role="alert"
          className={`${ALERT} ${failure.tone === 'warn' ? 'border-warn' : 'border-danger'}`}
        >
          {failure.text}
        </p>
      )}
      <div ref={box} className="contents">
        <TextField
          label={t(second ? 'aiPanel.web.pasteRetry' : 'aiPanel.web.paste')}
          rows={4}
          value={pasted}
          onChange={(value) => {
            setPasted(value);
            if (web.refused) onChange((now) => now && { ...now, refused: null });
          }}
          placeholder={t(
            second ? 'aiPanel.web.pasteRetryPlaceholder' : 'aiPanel.web.pastePlaceholder',
          )}
          error={
            web.refused
              ? t(`aiPanel.web.refused.${web.refused}`, { count: MAX_AI_RAW_OUTPUT })
              : undefined
          }
          onCard
        />
      </div>
      <div className={ROW}>
        <Button onClick={() => void copy(web.message)}>{t('aiPanel.web.copyAgain')}</Button>
        <Button onClick={() => void reopen()}>{t('aiPanel.web.reopen')}</Button>
        <div className="flex-1" />
        <Button onClick={() => onChange(null)}>{t('aiPanel.cancel')}</Button>
        {/* Off for a blank paste, by the rule of `checkWebAnswer` (review of PR 1066): characters
            that show nothing are blank too (DR6-168); a paste too long to be read never is
            (DR5-09). On the second attempt by `aria-disabled`: its own click emptied the box,
            and it keeps the focus (DR6-186). */}
        <Button
          variant="primary"
          disabled={blank && !second}
          aria-disabled={(blank && second) || undefined}
          onClick={check}
        >
          {t('aiPanel.web.save')}
        </Button>
      </div>
    </div>
  );
}
