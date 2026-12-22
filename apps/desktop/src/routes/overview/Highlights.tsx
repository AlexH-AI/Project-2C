import type { Highlight, HighlightRule, HighlightTone } from '@p2c/domain';
import { Mark, NavIcon, StateNote } from '@p2c/ui';
import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { isPlainPress, routeToHash } from '../../shell/routes';
import { BLOCK_HEAD, BLOCK_NOTE, BLOCK_TITLE, CARD_SKIN, FOCUS } from '../classes';
import { HIGHLIGHT_SCREEN, openHighlight } from './highlight-links';
import { highlightText, noHighlightText, type HighlightView } from './highlight-text';

/** The colour of a rule, on its mark and mixed into the disc behind it (column "Luật"). */
const TONE = {
  danger: 'bg-danger/15 text-danger',
  warn: 'bg-warn/15 text-warn',
  accent: 'bg-accent/15 text-accent',
  info: 'bg-info/15 text-info',
  ok: 'bg-ok/15 text-ok',
} as const satisfies Record<HighlightTone, string>;

const ICON = 'size-4';

/**
 * The mark of each rule (mockup `highlights`): alert, clock, coin, target, forecast, star, check,
 * each from the icons of `packages/ui`.
 */
const GLYPH: Record<HighlightRule, ReactNode> = {
  1: <Mark of="alert" className={ICON} stroke={1.7} />,
  2: <NavIcon name="clock" className={ICON} />,
  3: <NavIcon name="coin" className={ICON} />,
  4: <NavIcon name="target" className={ICON} />,
  5: <NavIcon name="forecast" className={ICON} />,
  6: <NavIcon name="star" className={ICON} />,
  7: <Mark of="check" className={ICON} stroke={1.7} />,
};

/**
 * "Điểm nhấn" (mockup tong-quan.html `#highlights`, `hlCard`): the sentences the rules give for
 * the period and scope on screen, four at most, each a link to where it points: a mark in the
 * colour of its rule, the main line, the line under it when it has one. With no rule matching the
 * card keeps its place with one line; `list` null is a period not started.
 */
export function Highlights({
  list,
  view,
}: {
  list: readonly Highlight[] | null;
  view: HighlightView;
}) {
  const title = t('highlights.title');
  return (
    <section aria-label={title} className={`${CARD_SKIN} flex flex-col px-3 pt-4.5 pb-3`}>
      <div className={`${BLOCK_HEAD} mb-2 px-2`}>
        <h2 className={BLOCK_TITLE}>{title}</h2>
        <span className={BLOCK_NOTE}>{t('highlights.meta')}</span>
      </div>
      {list && list.length > 0 ? (
        <ul className="m-0 grid list-none gap-0.5 p-0 max-xl:grid-cols-2 max-xl:gap-x-3">
          {list.map((one) => {
            const text = highlightText(one, view);
            return (
              <li key={one.rule} className="min-w-0">
                <a
                  href={routeToHash({ screen: HIGHLIGHT_SCREEN[one.target] })}
                  // Only a plain press goes there now: what is asked must not wait for a later visit.
                  onClick={(event) => {
                    if (isPlainPress(event)) openHighlight(one.target, view.period);
                  }}
                  className={`flex items-center gap-3 rounded-control px-2 py-2 text-fg no-underline hover:bg-fill-1 ${FOCUS}`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-8 flex-none place-items-center rounded-full ${TONE[one.tone]}`}
                  >
                    {GLYPH[one.rule]}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col wrap-anywhere tabular-nums">
                    <b className="text-md font-semibold">{text.main}</b>
                    {text.sub && <span className="text-sm text-fg-2">{text.sub}</span>}
                  </span>
                  <Mark of="next" className="size-3.5 flex-none text-fg-3" stroke={2} />
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-2">
          <StateNote
            size="card"
            icon={list ? 'check' : 'calendar'}
            title={list ? noHighlightText() : t('overview.stages.notStarted')}
            next={t(list ? 'highlights.noneNext' : 'highlights.notStartedNext')}
          />
        </div>
      )}
    </section>
  );
}
