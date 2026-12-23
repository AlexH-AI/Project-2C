import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { foundIn } from './customers/customer-search';

/*
 * The list under a search field (mockup search-rm-team.html `.sug`): the search of Khách hàng and
 * Tìm RM alike (review of PR 1489, T-583), and the command bar (`#palette`, review of PR 1491).
 */

/** The part typed, lit (mockup `.pal-o mark`). */
export function Lit({ text, query }: { text: string; query: string }) {
  const at = foundIn(text, query);
  if (!at) return text;
  return (
    <>
      {text.slice(0, at[0])}
      <mark className="bg-transparent font-bold text-accent">{text.slice(...at)}</mark>
      {text.slice(at[1])}
    </>
  );
}

const OPTION =
  'relative flex shrink-0 cursor-pointer items-center gap-2.5 rounded-control-sm px-2.5 text-md whitespace-nowrap';
/** The option picked: lighter, and on Windows 11 a gold bar at its left (mockup `.pal-o.sel`). */
const PICKED =
  'bg-fill-2 forced-colors:chosen-system win:before:absolute win:before:inset-y-2.5 win:before:left-0 win:before:w-0.75 win:before:rounded-full win:before:bg-accent';

/**
 * An option; under the pointer, one not picked lights, the one picked keeps --fill-2 (ui2.css).
 * `tall`: 40 px, as the command bar draws it (C1, mockup `.pal-o`); 36 px under a field.
 */
export function SearchOption(props: {
  id: string;
  picked: boolean;
  onPick: () => void;
  tall?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      id={props.id}
      role="option"
      aria-selected={props.picked}
      onClick={props.onPick}
      className={`${OPTION} ${props.tall ? 'min-h-10' : 'min-h-9'} ${props.picked ? PICKED : 'hover:bg-fill-1'}`}
    >
      {props.children}
    </div>
  );
}

/**
 * The list of `hits` for the text `query`: open while the field has the focus and something is
 * found. ↑ ↓ pick, Enter `pick`s the one picked, Esc `clear`s what is typed; the focus stays in the
 * field (`field`, its props). `restart` picks the first again, for a new text. A list that scrolls
 * gives the id of each option (`idOf`): the one picked stays in view, as `move()` of the mockup
 * keeps it (ui2.js). A list drawn whether the field has the focus or not (`alwaysShown`, the
 * command bar) is open while something is found, the option picked kept when the focus leaves.
 */
export function useSearchList<T>(
  hits: readonly T[],
  query: string,
  clear: () => void,
  pick: (hit: T) => void,
  idOf?: (hit: T) => string,
  { alwaysShown = false }: { alwaysShown?: boolean } = {},
) {
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const open = (alwaysShown || focused) && hits.length > 0;
  const at = Math.min(active, hits.length - 1);
  const shown = open && idOf ? idOf(hits[at]!) : undefined;
  useEffect(() => {
    if (shown) document.getElementById(shown)?.scrollIntoView({ block: 'nearest' });
  }, [shown]);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === 'Escape' && query !== '') clear();
    else if (open && step) setActive((at + step + hits.length) % hits.length);
    else if (open && event.key === 'Enter') pick(hits[at]!);
    else return;
    event.preventDefault();
  };
  return {
    focused,
    open,
    picked: open ? hits[at] : undefined,
    field: { onKeyDown, onFocus: () => setFocused(true), onBlur: () => setFocused(false) },
    restart: () => setActive(0),
  };
}
