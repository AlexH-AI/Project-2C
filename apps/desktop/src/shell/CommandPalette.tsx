import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { NavIcon, StateNote, useLeaveBehind, type NavIconName } from '@p2c/ui';
import { useTables, useToday } from '../data/AppDataContext';
import { t } from '../i18n';
import { customerIndex } from '../routes/customers/customer-search';
import { Lit, SearchOption, useSearchList } from '../routes/search-list';
import { TeamMark } from '../routes/team/TeamLook';
import { stageBadge } from '../routes/stage-badge';
import { commandTitle, paletteResults, type Command } from './command-palette';
import { CustomerName, ReadDots, useMasked, useMaskToggle, useNameMask } from './NameMask';
import { askCommand } from './palette-commands';
import { routeToHash, type Route } from './routes';
import { SECTION_ICONS } from './Sidebar';
import { navigate } from './useRoute';

/** Where each command runs; the mask of names runs where the command bar is. */
const COMMAND_AT: Record<Exclude<Command, 'mask'>, Route> = {
  appointment: { screen: 'appointments' },
  customer: { screen: 'customers' },
  team: { screen: 'team' },
  export: { screen: 'reports' },
  exportForecast: { screen: 'forecast' },
  backup: { screen: 'settings' },
};
const COMMAND_ICON: Record<Command, NavIconName> = {
  appointment: 'plus',
  customer: 'plus',
  team: 'plus',
  export: 'export',
  exportForecast: 'export',
  backup: 'data',
  mask: 'eye',
};

const KBD =
  'mr-1 rounded-chip bg-fill-2 px-1.5 py-0.5 text-xs text-fg-2 inset-ring inset-ring-hairline';

type Named = { readonly name: string } | undefined;
/** What a row says after its name: drawn, and in the `title` a hover reads the row whole by. */
const customerSub = (rm: Named, team: Named) =>
  t('customers.search.sub', { rm: rm?.name ?? '', team: team?.name ?? '' });
const rmSub = (team: Named) => t('team.searchRm.sub', { team: team?.name ?? '' });

interface Option {
  readonly key: string;
  readonly kind: string;
  readonly pick: () => void;
  readonly face: ReactNode;
}

/**
 * The command bar (VA8, mockup search-rm-team.html `#palette`): a field over four groups, the
 * customers, the RMs, the screens and the commands (`paletteResults`). ↑ ↓ pick, Enter opens: a
 * customer's profile, an RM's page, a screen; a command runs at once or opens its dialog on its
 * screen (`askCommand`). Esc, a press on what is dimmed or the key again closes it, and the focus
 * goes back where it was; gone from the page (a row of a menu), to `fallback`, the name of the
 * screen (review of PR 1491). A masked name is found by the real one, shown masked and never lit.
 */
export function CommandPalette({
  onClose,
  fallback,
}: {
  onClose: () => void;
  fallback: RefObject<HTMLElement | null>;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const { customers, people, teams } = useTables();
  const today = useToday();
  const { masked } = useNameMask();
  const shown = useMasked();
  const toggleMask = useMaskToggle();
  const index = useMemo(
    () => customerIndex({ customers, people, teams }),
    [customers, people, teams],
  );
  const found = paletteResults(query, { index, people, teams, today });
  useLeaveBehind(dialog);

  // Kept from the first run, as `Dialog` keeps it: StrictMode runs the effect again once the focus
  // is in the field.
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    opener.current ??= document.activeElement;
    // The name of the screen stays from screen to screen (`Toolbar`).
    const name = fallback.current;
    dialog.current?.showModal();
    return () => {
      const back = opener.current;
      const to = back instanceof HTMLElement && back.isConnected ? back : name;
      to?.focus({ preventScroll: true });
    };
  }, [fallback]);
  // Where the press that ends in a click began: a drag out of the field ends on the dialog itself.
  const pressedOn = useRef<EventTarget | null>(null);

  const go = (route: Route) => () => navigate(routeToHash(route));
  const run = (command: Command) => () => {
    if (command === 'mask') return toggleMask();
    navigate(routeToHash(COMMAND_AT[command]));
    askCommand(command);
  };
  const kind = (key: 'customer' | 'screen' | 'command') => t(`palette.kind.${key}`);
  const groups: [string, Option[]][] = [
    [
      t('palette.group.customers'),
      found.customers.map(({ customer, rm, team }) => ({
        key: `c-${customer.id}`,
        kind: kind('customer'),
        pick: go({ screen: 'customer', id: customer.id }),
        face: (
          <>
            {stageBadge(customer.stage)}
            {/* Cut by an ellipsis once too long: a hover reads the words as drawn, the name
                masked or not (`title`). */}
            <span
              title={`${shown.name(customer.name)} ${customerSub(rm, team)}`}
              className="min-w-0 flex-1 truncate"
            >
              <b className="font-semibold">
                {masked ? (
                  <CustomerName name={customer.name} />
                ) : (
                  <Lit text={customer.name} query={query} />
                )}
              </b>{' '}
              <span className="text-sm text-fg-2">{customerSub(rm, team)}</span>
            </span>
            <span className="text-xs text-fg-2 tabular-nums">
              <Lit text={customer.code} query={query} />
            </span>
          </>
        ),
      })),
    ],
    [
      t('palette.group.rms'),
      found.rms.map(({ rm, team }) => ({
        key: `r-${rm.id}`,
        kind: t('team.searchRm.kind'),
        pick: go({ screen: 'rm', id: rm.id }),
        face: (
          <span
            title={`${t('rmPage.role')} ${rm.name} ${rmSub(team)}`}
            className="min-w-0 flex-1 truncate"
          >
            {t('rmPage.role')}{' '}
            <b className="font-semibold">
              <Lit text={rm.name} query={query} />
            </b>{' '}
            <span className="text-sm text-fg-2">
              {team && <TeamMark team={team} />} {rmSub(team)}
            </span>
          </span>
        ),
      })),
    ],
    [
      t('palette.group.screens'),
      found.screens.map((section) => ({
        key: `s-${section}`,
        kind: kind('screen'),
        pick: go({ screen: section }),
        face: (
          <>
            <NavIcon name={SECTION_ICONS[section]} className="size-4 text-fg-2" />
            <span className="min-w-0 flex-1 truncate">
              <Lit text={t(`screen.${section}`)} query={query} />
            </span>
          </>
        ),
      })),
    ],
    [
      t('palette.group.commands'),
      found.commands.map((command) => ({
        key: `k-${command}`,
        kind: kind('command'),
        pick: run(command),
        face: (
          <>
            <NavIcon name={COMMAND_ICON[command]} className="size-4 text-fg-2" />
            <span className="min-w-0 flex-1 truncate">
              <Lit text={commandTitle(command, today)} query={query} />
            </span>
          </>
        ),
      })),
    ],
  ];
  const options = groups.flatMap(([, list]) => list);
  const pick = (option: Option) => {
    onClose();
    option.pick();
  };
  // Esc with something typed closes too: the bar has no text of its own to clear.
  const optionId = (option: Option) => `${id}-${option.key}`;
  // The list is drawn in the box whatever has the focus: open by it, not by the field (T-624).
  const list = useSearchList(options, query, onClose, pick, optionId, { alwaysShown: true });

  return (
    <dialog
      ref={dialog}
      data-palette=""
      aria-label={t('palette.label')}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A press on what is dimmed lands on the dialog itself, outside its box; a click there that
      // began in the box is a drag, selecting the words typed (review of PR 1491).
      onPointerDown={(event) => (pressedOn.current = event.target)}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedOn.current === event.currentTarget)
          onClose();
      }}
      className="pop motion-palette m-auto mt-21 w-155 max-w-full flex-col overflow-hidden rounded-pop p-0 text-fg open:flex"
    >
      <div className="flex h-14 flex-none items-center gap-3 border-b border-hairline pr-4 pl-4.5 text-fg-2">
        <NavIcon name="search" className="size-5" />
        <input
          type="text"
          role="combobox"
          aria-label={t('palette.label')}
          aria-autocomplete="list"
          aria-expanded={list.open}
          aria-controls={`${id}-list`}
          aria-activedescendant={list.picked && optionId(list.picked)}
          placeholder={t('palette.placeholder')}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            list.restart();
            setQuery(event.target.value);
          }}
          {...list.field}
          className="h-full min-w-0 flex-1 bg-transparent text-title text-fg outline-none placeholder:text-fg-3"
        />
        <kbd className={KBD}>{t('palette.key.close')}</kbd>
      </div>
      <div
        id={`${id}-list`}
        role="listbox"
        aria-label={t('palette.label')}
        // A press on the list keeps the focus in the field, where ↑ ↓ and Enter go on.
        onMouseDown={(event) => event.preventDefault()}
        className="max-h-117.5 min-h-0 overflow-y-auto px-1.5 pt-1 pb-1.5 empty:p-0"
      >
        {groups.map(
          ([name, rows], group) =>
            rows.length > 0 && (
              <div
                key={name}
                role="group"
                aria-labelledby={`${id}-g${group}`}
                className="flex flex-col"
              >
                <span
                  id={`${id}-g${group}`}
                  className="px-2.5 pt-2.25 pb-1 text-xs font-semibold text-fg-3"
                >
                  {name}
                </span>
                {rows.map((option) => (
                  <SearchOption
                    key={option.key}
                    id={optionId(option)}
                    picked={option === list.picked}
                    onPick={() => pick(option)}
                    tall
                  >
                    {option.face}
                    <span className="min-w-11 text-right text-xs text-fg-2">
                      {option.kind}
                      {option === list.picked && ` ${t('palette.kind.picked')}`}
                    </span>
                  </SearchOption>
                ))}
              </div>
            ),
        )}
      </div>
      {/* Beside the list, as a list holds only its options and their groups (review of PR 1491). */}
      {options.length === 0 && (
        <div role="status" className="px-1.5 pt-1 pb-1.5">
          <StateNote
            size="card"
            icon="search"
            // What is typed may hold a name: masked, it shows as dots read "đã ẩn", as on Khách hàng.
            title={<ReadDots text={t('palette.none', { text: shown.text(query.trim()) })} />}
            next={t('palette.noneNext')}
          />
        </div>
      )}
      <div className="flex flex-none flex-wrap gap-x-4 gap-y-1.5 border-t border-hairline px-4.5 py-2.25 text-xs text-fg-2">
        <span>
          <kbd className={KBD}>
            <Arrow up />
          </kbd>
          <kbd className={KBD}>
            <Arrow />
          </kbd>
          {t('palette.hint.pick')}
        </span>
        {(['open', 'close'] as const).map((key) => (
          <span key={key}>
            <kbd className={KBD}>{t(`palette.key.${key}`)}</kbd>
            {t(`palette.hint.${key}`)}
          </span>
        ))}
        <span className="ml-auto">
          <kbd className={KBD}>{t('palette.key.anywhere')}</kbd>
          {t('palette.hint.anywhere')}
        </span>
      </div>
    </dialog>
  );
}

/**
 * ↑ or ↓ of a key, drawn: written in vi.ts, the two arrows would be marks the token guard then
 * forbids in the sort arrows of `table-view.ts` of packages/ui.
 */
function Arrow({ up }: { up?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`inline size-3 fill-none stroke-current align-middle ${up ? '' : 'rotate-180'}`}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  );
}
