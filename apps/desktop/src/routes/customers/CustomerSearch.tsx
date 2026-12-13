import { useId, type RefObject } from 'react';
import { NavIcon } from '@p2c/ui';
import { t } from '../../i18n';
import { CustomerName, useMasked, useNameMask } from '../../shell/NameMask';
import { routeToHash } from '../../shell/routes';
import { navigate } from '../../shell/useRoute';
import { Lit, SearchOption, useSearchList } from '../search-list';
import { stageBadge } from '../stage-badge';
import type { CustomerFound, CustomerHit } from './customer-search';

/**
 * The search of Khách hàng (C1, mockup search-rm-team.html `#customers`): a combobox whose list
 * names the best matches "KH – RM – Team", those out of `view` in a group of their own (`#ask` 6).
 * ↑ ↓ pick, Enter opens the profile, Esc clears what is typed; the focus stays in the field. A
 * masked name is found by the real one and shown masked, never lit.
 */
export function CustomerSearch({
  query,
  onQuery,
  found,
  view,
  field,
}: {
  query: string;
  onQuery: (query: string) => void;
  found: CustomerFound | null;
  view: string;
  /** The field, which "Bỏ tìm" gives the focus back to. */
  field: RefObject<HTMLInputElement | null>;
}) {
  const id = useId();
  const { masked } = useNameMask();
  const shown = useMasked();
  const hits = found ? [...found.inside, ...found.outside] : [];
  const pick = (hit: CustomerHit) =>
    navigate(routeToHash({ screen: 'customer', id: hit.customer.id }));
  const list = useSearchList(hits, query, () => onQuery(''), pick);

  const options = (items: readonly CustomerHit[]) =>
    items.map((hit) => {
      const { customer, rm, team } = hit;
      const sub = t('customers.search.sub', { rm: rm?.name ?? '', team: team?.name ?? '' });
      return (
        <SearchOption
          key={customer.id}
          id={`${id}-${customer.id}`}
          picked={hit === list.picked}
          onPick={() => pick(hit)}
        >
          {stageBadge(customer.stage)}
          {/* Cut by an ellipsis once too long: a hover reads the words as drawn, the name masked
              or not (`title`). */}
          <span title={`${shown.name(customer.name)} ${sub}`} className="min-w-0 flex-1 truncate">
            <b className="font-semibold">
              {masked ? (
                <CustomerName name={customer.name} />
              ) : (
                <Lit text={customer.name} query={query} />
              )}
            </b>{' '}
            <span className="text-sm text-fg-2">{sub}</span>
          </span>
          <span className="text-xs text-fg-2 tabular-nums">
            <Lit text={customer.code} query={query} />
          </span>
        </SearchOption>
      );
    });
  const group = (label: 'inView' | 'outOfView', items: readonly CustomerHit[]) =>
    items.length > 0 && (
      <div role="group" aria-labelledby={`${id}-${label}`} className="flex flex-col">
        <span id={`${id}-${label}`} className="px-2.5 pt-2 pb-1 text-xs font-semibold text-fg-3">
          {t(`customers.search.${label}`, { scope: view })}
        </span>
        {options(items)}
      </div>
    );

  return (
    <div className="relative w-95 max-w-full">
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-2">
        <NavIcon name="search" />
      </span>
      <input
        ref={field}
        type="text"
        role="combobox"
        aria-label={t('customers.search.label')}
        aria-autocomplete="list"
        aria-expanded={list.open}
        aria-controls={list.open ? `${id}-list` : undefined}
        aria-activedescendant={list.picked && `${id}-${list.picked.customer.id}`}
        placeholder={t('customers.search.placeholder')}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          list.restart();
          onQuery(event.target.value);
        }}
        {...list.field}
        className="field h-8.5 w-full rounded-field pr-2.75 pl-8.5 text-md"
      />
      {list.open && (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label={t('customers.search.list')}
          // A press on the list keeps the focus in the field: its blur would close the list first.
          onMouseDown={(event) => event.preventDefault()}
          className="pop absolute top-full left-0 z-20 mt-1.5 flex w-120 max-w-screen flex-col rounded-menu p-1.5"
        >
          {found!.outside.length > 0 ? (
            <>
              {group('inView', found!.inside)}
              {group('outOfView', found!.outside)}
            </>
          ) : (
            options(hits)
          )}
        </div>
      )}
    </div>
  );
}
