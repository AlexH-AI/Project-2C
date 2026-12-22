import { useCallback, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { listTrash, type Database, type TrashRow } from '@p2c/db';
import type { CalendarDate } from '@p2c/domain';
import {
  Button,
  DataTable,
  DialogFocusFallback,
  PolicyBadge,
  Segmented,
  StateNote,
  type DataTableColumn,
} from '@p2c/ui';
import { useAppData, useQuery, useToday } from '../data/AppDataContext';
import { joinParts, t } from '../i18n';
import { useNameMask } from '../shell/NameMask';
import { ALERT, FOCUS, HEADING, RED_BLOCK, SETTINGS_SECTION } from './classes';
import { ConfirmWordDialog } from './ConfirmWordDialog';
import { RestoreDialog } from './RestoreDialog';
import { stageBadge } from './stage-badge';
import {
  TRASH_FILTERS,
  TRASH_MORE,
  blockedReason,
  canPurge,
  deletedAtText,
  deletedCell,
  filterParts,
  filterTrash,
  goneText,
  keptReason,
  ownerParts,
  purgedNotice,
  purgeFailure,
  purgePlan,
  purgeReminder,
  purgeView,
  recordBadge,
  recordDetail,
  recordTitle,
  restoreLabel,
  restoredNames,
  restoredNotice,
  shownRow,
  trashCounts,
  trashNames,
  type PurgedNotice,
  type PurgeRefusal,
  type PurgeView,
  type TrashFilter,
  type TrashNames,
} from './trash-view';

/** The line saying why a row is blocked, which its restore button is described by (DR6-43). */
const reasonId = (row: TrashRow) => `trash-blocked-${row.kind}-${row.id}`;

/**
 * The kinds whose record is a name. The lines of "Bản ghi" that may hold a name (such a record,
 * why a row is blocked or kept) break a long one anywhere, so the table stays in the window; a day
 * and a status keep their words, and with them the width the column had (DR6-170).
 */
const NAMED: readonly TrashRow['kind'][] = ['customer', 'person', 'team'];

function RecordCell({
  row,
  names,
  today,
}: {
  row: TrashRow;
  names: TrashNames;
  today: CalendarDate;
}) {
  const badge = recordBadge(row);
  const detail = recordDetail(row, names);
  return (
    <>
      <b className="flex flex-wrap items-center gap-1.5 font-semibold">
        <span className={NAMED.includes(row.kind) ? 'min-w-0 wrap-anywhere' : undefined}>
          {recordTitle(row, today)}
        </span>
        {badge && 'stage' in badge && stageBadge(badge.stage, badge.text)}
      </b>
      {badge && 'status' in badge && <PolicyBadge status={badge.status} label={badge.text} />}
      {detail && <span className="block text-xs text-fg-3">{detail}</span>}
      {row.blocked && (
        <span id={reasonId(row)} className="mt-1 block text-xs wrap-anywhere text-warn">
          {blockedReason(row, row.blocked, names)}
        </span>
      )}
      {row.keptBy && (
        <span className="mt-1 block text-xs wrap-anywhere text-info">{keptReason(row.keptBy)}</span>
      )}
    </>
  );
}

function OwnerCell({ row, names }: { row: TrashRow; names: TrashNames }) {
  const parts = ownerParts(row, names);
  if (parts.length === 0) return <span className="text-fg-3">{t('trash.owner.none')}</span>;
  // By place: a team's bare name could read as another part. Two names fit under the cap on their
  // line; a longer one breaks there, even with no space, so the table stays in the window
  // (DR6-170).
  return (
    <span className="block max-w-96 wrap-anywhere">
      {parts.map((owner, index) => (
        <span key={index}>
          {index > 0 && ` ${t('sep.dot')} `}
          {owner.text}
          {owner.deleted && <span className="text-fg-3"> {goneText(owner)}</span>}
        </span>
      ))}
    </span>
  );
}

/**
 * The columns of mockup 11a; the last one restores a row, off while it is blocked. "Bản ghi" holds
 * names and dd/mm/yyyy days alike, which no order sorts together: it does not sort (DR6-43). An
 * appointment's status there goes by `today` (NT-TR-07). "Thuộc" sorts and filters by the name of a
 * team, without when it was deleted.
 */
const trashColumns = (
  onRestore: (row: TrashRow) => void,
  names: TrashNames,
  today: CalendarDate,
  masked: boolean,
): ReadonlyArray<DataTableColumn<TrashRow>> => [
  {
    id: 'kind',
    header: t('trash.col.kind'),
    kind: 'text',
    value: (row) => t(`trash.kind.${row.kind}`),
    cell: (row) => (
      <span className="text-xs font-bold tracking-wider whitespace-nowrap text-fg-3">
        {t(`trash.kind.${row.kind}`)}
      </span>
    ),
  },
  {
    id: 'record',
    header: t('trash.col.record'),
    kind: 'text',
    sortable: false,
    value: (row) => recordTitle(row, today),
    cell: (row) => <RecordCell row={shownRow(row, masked)} names={names} today={today} />,
  },
  {
    id: 'owner',
    header: t('trash.col.owner'),
    kind: 'text',
    value: (row) => ownerParts(row)[0]?.text ?? '',
    cell: (row) => <OwnerCell row={shownRow(row, masked)} names={names} />,
  },
  {
    id: 'deletedAt',
    header: t('trash.col.deletedAt'),
    kind: 'number',
    value: (row) => Date.parse(row.deletedAt),
    cell: (row) => deletedCell(row, names),
    // Past the minute it takes a second line: the table stays in its card (T-662).
    cellClass: (row) => (deletedCell(row, names) === deletedAtText(row) ? 'whitespace-nowrap' : ''),
  },
  {
    id: 'actions',
    header: t('trash.col.actions'),
    headerHidden: true,
    kind: 'text',
    align: 'end',
    sortable: false,
    value: () => '',
    cell: (row) => (
      <Button
        disabled={row.blocked !== undefined}
        aria-label={restoreLabel(shownRow(row, masked), names, today)}
        aria-describedby={row.blocked && reasonId(row)}
        onClick={() => onRestore(row)}
      >
        {t('trash.restore')}
      </Button>
    ),
  },
];

/**
 * Under `xl` the cells are 6 px from their edges (`compact` of DataTable), as those of a team's
 * members: in English, beside "Lost opportunity", the table ran past its card at 1 100 px (T-662).
 */
const SMALL_WINDOW = 'max-xl:[&_:is(td,th)]:px-1.5';

/** The line at the head of the card: what was restored (11e) or purged (11j), or a purge refused. */
type Notice =
  | { readonly kind: 'restored'; readonly row: TrashRow }
  | { readonly kind: 'purged'; readonly view: PurgedNotice }
  | { readonly kind: 'refused'; readonly view: PurgeRefusal };

/**
 * Mockups 11e, 11j: what was restored, with a link to where it is now, or what was purged. It takes
 * the focus once its dialog closes, the button that opened it gone or off (DR6-83).
 */
function Done({
  title,
  link,
  children,
  ref,
}: {
  title: string;
  link?: { readonly href: string; readonly text: string };
  children: ReactNode;
  ref: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="status"
      className="mb-3 flex items-center gap-3 rounded-control border border-ok bg-surface-0 px-3 py-2 text-sm wrap-anywhere"
    >
      <span aria-hidden="true" className="font-bold text-ok">
        {t('trash.done.mark')}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block font-semibold">{title}</b>
        {children && <span className="text-fg-2">{children}</span>}
      </div>
      {link && (
        <a
          href={link.href}
          className="rounded-control border border-border bg-surface-2 px-2.5 py-1 whitespace-nowrap text-fg no-underline hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {link.text}
        </a>
      )}
    </div>
  );
}

/**
 * The line at the head of the card once a dialog closed: `Done`, or a purge refused. A record
 * restored is named as the trash of `rows` named it, the record among them again (T-633).
 */
function NoticeLine({
  notice,
  rows,
  ref,
}: {
  notice: Notice;
  rows: readonly TrashRow[];
  ref: Ref<HTMLDivElement>;
}) {
  const { masked } = useNameMask();
  const restored = notice.kind === 'restored' ? notice.row : null;
  const names = useMemo(
    () => restored && restoredNames(rows, restored, masked),
    [rows, restored, masked],
  );
  switch (notice.kind) {
    case 'restored': {
      // The record itself, so the line follows the mask turned on or off after it (VA6b).
      const { title, detail, href, open } = restoredNotice(
        shownRow(notice.row, masked),
        names ?? undefined,
      );
      return (
        <Done ref={ref} title={title} link={{ href, text: open }}>
          {detail}
        </Done>
      );
    }
    case 'purged': {
      // Sentence by sentence, side by side, as Nạp lại and Nhập backup place "Backup: …".
      const { title, deleted, kept, backup } = notice.view;
      return (
        <Done ref={ref} title={title}>
          {deleted}
          {kept && <> {kept}</>}
          {backup && <> {backup}</>}
        </Done>
      );
    }
    case 'refused':
      return <Refused notice={notice.view} />;
  }
}

/** Mockup 11j: a purge refused, at the same place; nothing changed (D7, D8, D9). */
function Refused({ notice }: { notice: PurgeRefusal }) {
  return (
    <p role="alert" className={`${ALERT} mb-3 border-danger text-sm`}>
      <b className={`mb-1 block text-danger ${RED_BLOCK}`}>{notice.title}</b>
      <span className="text-fg-2">{notice.detail}</span>
    </p>
  );
}

/**
 * Mockup 11i: what the purge deletes for good, kind by kind, and what it keeps (TR-11, TR-12), as
 * the list read it when the dialog opened. Typing the word confirms, as for Nạp lại (10c); then the
 * exe backs the file up and purges. Closes with the notice of what came of it.
 */
function PurgeDialog({ view, onClose }: { view: PurgeView; onClose: (notice?: Notice) => void }) {
  const data = useAppData();

  const purge = async () => {
    try {
      onClose({ kind: 'purged', view: purgedNotice(await data.purgeTrash()) });
    } catch (error) {
      onClose({ kind: 'refused', view: purgeFailure(error) });
    }
  };

  return (
    <ConfirmWordDialog
      title={t('trash.purge.title')}
      subtitle={view.subtitle}
      word={t('trash.purge.word')}
      confirmLabel={t(data.hasFile ? 'trash.purge.confirmWithBackup' : 'trash.purge.confirm')}
      runningLabel={t('trash.purge.running')}
      run={purge}
      onClose={() => onClose()}
    >
      <p className="m-0 text-fg-2">{t('trash.purge.intro')}</p>
      <dl className="m-0 flex flex-col gap-1.5 tabular-nums">
        {view.facts.map((fact) => (
          <div key={fact.term} className="flex gap-3">
            <dt className="w-20 shrink-0 text-fg-3">{fact.term}</dt>
            <dd className="m-0">{fact.text}</dd>
          </div>
        ))}
      </dl>
      {view.kept && (
        <p className={`${ALERT} border-info`}>
          <b className="block">{view.kept}</b>
          {t('trash.purge.keptHelp')}
        </p>
      )}
      <p className={`${ALERT} border-warn`}>
        <b className="block">{t('trash.purge.final')}</b>
        {t('trash.purge.finalHelp')}
      </p>
      <p className={`${ALERT} border-info`}>
        {t(data.hasFile ? 'trash.purge.backup' : 'settings.demo.confirmWeb')}
      </p>
    </ConfirmWordDialog>
  );
}

/**
 * Settings → Thùng rác (spec Phase 6 §4.2, mockup trash.html 11a, 11d, 11e, 11h–11j): every deleted
 * record, newest deletion first, whatever the scope of the top bar (TR-7), with why it cannot come
 * back or why a purge keeps it; and the purge of them all.
 */
export function TrashSection() {
  const { hasFile } = useAppData();
  const today = useToday();
  // `today` is the point: `listTrash` reads the day from the database's clock, so a new day is a new
  // read, and a record dated after today (TR-5) can come back on its day without a write (DR6-43).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useQuery(useCallback((db: Database) => listTrash(db), [today]));
  const [filter, setFilter] = useState<TrashFilter>('all');
  const [query, setQuery] = useState('');
  const [restoring, setRestoring] = useState<TrashRow | null>(null);
  const [purging, setPurging] = useState<PurgeView | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const done = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  // Of every row, whatever the filter (DR6-151).
  const { masked } = useNameMask();
  // As shown: two customers of one set of first letters are told apart too (VA6b).
  const names = useMemo(() => trashNames(rows.map((row) => shownRow(row, masked))), [rows, masked]);
  const columns = useMemo(
    () => trashColumns(setRestoring, names, today, masked),
    [names, today, masked],
  );
  const counts = useMemo(() => trashCounts(rows), [rows]);
  const shown = useMemo(() => filterTrash(rows, filter, query), [rows, filter, query]);
  const reminder = purgeReminder(rows.length);
  const options = TRASH_FILTERS.map((kind) => ({
    value: kind,
    label: t('trash.kindCount', { label: t(`trash.kind.${kind}`), count: counts[kind] }),
  }));
  return (
    <section aria-labelledby="trash-title" className={`${SETTINGS_SECTION} ${SMALL_WINDOW}`}>
      <div className="mb-1 flex items-baseline gap-2">
        <h2 id="trash-title" className={HEADING}>
          {t('trash.title')}
        </h2>
        <span className="text-xs text-fg-3 tabular-nums">
          {t('trash.count', { count: rows.length })}
        </span>
        {rows.length > 0 && (
          <Button
            variant="danger"
            className="ml-auto"
            disabled={!canPurge(rows)}
            // The plan of every row, whatever the filter (TR-11), read once: the dialog runs
            // `keptRecords` neither as it opens nor on the data it purged as it closes (review of
            // PR 710).
            onClick={() => setPurging(purgeView(purgePlan(rows)))}
          >
            {t('trash.purge.open')}
          </Button>
        )}
      </div>
      <p className="m-0 mb-3 text-sm text-fg-2">{t(hasFile ? 'trash.helpFile' : 'trash.help')}</p>
      {reminder && <p className={`${ALERT} mb-3 border-info text-sm`}>{reminder}</p>}
      {notice && <NoticeLine ref={done} notice={notice} rows={rows} />}
      {rows.length > 0 && (
        <div className="mb-2.5 flex flex-wrap items-center gap-3">
          <Segmented
            label={t('trash.kinds')}
            options={options}
            value={filter}
            onChange={setFilter}
          />
          {/* A search box without a field label, as in mockup 11a; its name is for screen readers. */}
          <input
            type="search"
            aria-label={t('trash.search')}
            placeholder={t('trash.searchPlaceholder')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            className={`min-w-56 flex-1 rounded-control border border-border-control bg-surface-0 px-2 py-1.5 text-sm text-fg placeholder:text-fg-3 ${FOCUS}`}
          />
        </div>
      )}
      {/* Empty, the table keeps its headers (mockup components.html 09): nothing deleted yet, or
          nothing under the filter, which the note names and can clear. */}
      <DataTable
        ref={table}
        label={t('trash.table')}
        columns={columns}
        rows={shown}
        getRowId={(row) => `${row.kind}-${row.id}`}
        initialSort={{ id: 'deletedAt', desc: true }}
        moreLabels={TRASH_MORE}
        resetKey={`${filter}|${query}`}
        empty={
          rows.length === 0 ? (
            <StateNote
              size="table"
              icon="trash"
              title={t('trash.empty')}
              next={t('trash.emptyHelp')}
            />
          ) : (
            <StateNote
              size="table"
              icon="search"
              title={t('trash.noMatch')}
              next={t('trash.noMatchNext', {
                parts: joinParts(filterParts(filter, query)),
              })}
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setFilter('all');
                    setQuery('');
                    // The button goes with its click: the focus stays on the table it filled.
                    table.current?.focus();
                  }}
                >
                  {t('filter.clear')}
                </Button>
              }
            />
          )
        }
      />
      {/* A row restored goes with its button; a purge takes its button away, or leaves it off when
          every record left is kept: the notice takes the focus as the dialog goes (11j, DR6-186). */}
      <DialogFocusFallback value={() => done.current}>
        {restoring && (
          <RestoreDialog
            row={restoring}
            names={names}
            onClose={() => setRestoring(null)}
            onRestored={() => {
              setNotice({ kind: 'restored', row: restoring });
              setRestoring(null);
            }}
          />
        )}
        {purging && (
          <PurgeDialog
            view={purging}
            onClose={(outcome) => {
              setPurging(null);
              if (outcome) setNotice(outcome);
            }}
          />
        )}
      </DialogFocusFallback>
    </section>
  );
}
