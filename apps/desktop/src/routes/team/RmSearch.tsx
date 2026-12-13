import { useId, useMemo, useState } from 'react';
import type { Person, Team } from '@p2c/domain';
import { NavIcon, StateNote } from '@p2c/ui';
import { t } from '../../i18n';
import { routeToHash } from '../../shell/routes';
import { navigate } from '../../shell/useRoute';
import { Lit, SearchOption, useSearchList } from '../search-list';
import { rmMatches, type RmHit } from './rm-search';
import { TeamMark } from './TeamLook';

const POP =
  'pop absolute top-full left-0 z-20 mt-1.5 flex w-120 max-w-screen flex-col rounded-menu';

/** "– <team>" after the name of an RM: drawn, and in the `title` a hover reads the row whole by. */
const subOf = (hit: RmHit) => t('team.searchRm.sub', { team: hit.team?.name ?? '' });

/**
 * "Tìm RM" of Team & nhân sự (C2b, mockup search-rm-team.html `#team`): a combobox whose list names
 * the best matches "RM Họ tên – Team" (`rmMatches`). ↑ ↓ pick, Enter or a click opens the page of
 * the RM, Esc clears what is typed; the focus stays in the field.
 */
export function RmSearch({ people, teams }: { people: readonly Person[]; teams: readonly Team[] }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const found = useMemo(() => rmMatches(people, teams, query), [people, teams, query]);
  const pick = (hit: RmHit) => navigate(routeToHash({ screen: 'rm', id: hit.rm.id }));
  const list = useSearchList(found ?? [], query, () => setQuery(''), pick);

  return (
    <div className="relative w-95 max-w-full">
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-2">
        <NavIcon name="search" />
      </span>
      <input
        type="text"
        role="combobox"
        aria-label={t('team.searchRm.label')}
        aria-autocomplete="list"
        aria-expanded={list.open}
        aria-controls={list.open ? `${id}-list` : undefined}
        aria-activedescendant={list.picked && `${id}-${list.picked.rm.id}`}
        placeholder={t('team.searchRm.placeholder')}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          list.restart();
          setQuery(event.target.value);
        }}
        {...list.field}
        className="field h-8.5 w-full rounded-field pr-2.75 pl-8.5 text-md"
      />
      {list.open && (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label={t('team.searchRm.list')}
          // A press on the list keeps the focus in the field: its blur would close the list first.
          onMouseDown={(event) => event.preventDefault()}
          className={`${POP} p-1.5`}
        >
          {found!.map((hit) => (
            <SearchOption
              key={hit.rm.id}
              id={`${id}-${hit.rm.id}`}
              picked={hit === list.picked}
              onPick={() => pick(hit)}
            >
              <span
                title={`${t('rmPage.role')} ${hit.rm.name} ${subOf(hit)}`}
                className="min-w-0 flex-1 truncate"
              >
                {t('rmPage.role')}{' '}
                <b className="font-semibold">
                  <Lit text={hit.rm.name} query={query} />
                </b>{' '}
                <span className="text-sm text-fg-2">
                  {/* The team with its icon (C3, mockup `.pal-o .tmark`). */}
                  {hit.team && <TeamMark team={hit.team} />} {subOf(hit)}
                </span>
              </span>
              <span className="text-xs text-fg-2">{t('team.searchRm.kind')}</span>
            </SearchOption>
          ))}
        </div>
      )}
      {list.focused && found?.length === 0 && (
        <div role="status" className={POP}>
          <StateNote
            size="card"
            icon="search"
            title={t('team.searchRm.none', { text: query.trim() })}
            next={t('team.searchRm.noneNext')}
          />
        </div>
      )}
    </div>
  );
}
