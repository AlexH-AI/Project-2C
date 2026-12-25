import { useId, type ReactNode } from 'react';

export interface PickCard<T extends string> {
  value: T;
  /** The name, in bold. */
  title: ReactNode;
  /** Smaller beside the name: the long name of a currency. */
  aside?: ReactNode;
  /** The line under the name. */
  text: ReactNode;
  /** The line is a figure, in the colour of text and tabular digits: how an amount is written. */
  figure?: boolean;
  /** Shown in place but not selectable (mockup `.pick.off`). */
  disabled?: boolean;
  /**
   * As `disabled`, but its line says why: the keys reach it still, and the line is read as its
   * description (`aria-disabled`).
   */
  unavailable?: boolean;
  /** The language the card is written in, when it is not the page's. */
  lang?: string;
}

interface PickCardsProps<T extends string> {
  /** The id of the heading that names the group. */
  labelledBy: string;
  /** The id of a line that says more, such as why some cards cannot be picked. */
  describedBy?: string;
  options: ReadonlyArray<PickCard<T>>;
  /** Null while none is picked. */
  value: T | null;
  onChange: (value: T) => void;
  /** Cards a row; four and three fall to two in a narrow window (mockup `.picks`). */
  columns: 2 | 3 | 4;
}

const COLUMNS = {
  2: 'grid-cols-2',
  3: 'grid-cols-3 max-md:grid-cols-2',
  4: 'grid-cols-4 max-md:grid-cols-2',
} as const;

/**
 * A row of cards to pick one of (mockup ngon-ngu-tien-te.html #wizard, `.picks` / `.pick` of
 * ui2.css section 18): each a card holding a radio, so arrow keys move between those that can be
 * picked, past the others, and Tab reaches the group once. The one picked has a gold edge and a
 * check; one that cannot be picked has no fill. The setup's three steps; Settings → Language.
 */
export function PickCards<T extends string>({
  labelledBy,
  describedBy,
  options,
  value,
  onChange,
  columns,
}: PickCardsProps<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={`grid gap-3 ${COLUMNS[columns]}`}
    >
      {options.map((option, index) => (
        <label
          key={option.value}
          lang={option.lang}
          className="pick press-card relative flex min-w-0 cursor-pointer flex-col items-start gap-1 rounded-card px-4 py-3.5 text-left has-disabled:cursor-not-allowed has-aria-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            disabled={option.disabled}
            aria-disabled={option.unavailable || undefined}
            aria-labelledby={option.unavailable ? `${name}-${index}` : undefined}
            aria-describedby={option.unavailable ? `${name}-${index}-why` : undefined}
            onChange={() => {
              if (!option.unavailable) onChange(option.value);
            }}
            className="absolute inset-0 m-0 cursor-pointer opacity-0 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
          />
          <b
            id={`${name}-${index}`}
            className={`flex flex-wrap items-baseline gap-x-2 pr-5 text-lg font-semibold ${option.disabled || option.unavailable ? 'text-fg-2' : ''}`}
          >
            {option.title}
            {option.aside && (
              <small className="text-sm font-medium text-fg-2">{option.aside}</small>
            )}
          </b>
          <span
            id={`${name}-${index}-why`}
            className={
              option.figure
                ? `text-md tabular-nums ${option.disabled ? 'text-fg-2' : 'text-fg'}`
                : 'text-sm text-fg-2'
            }
          >
            {option.text}
          </span>
        </label>
      ))}
    </div>
  );
}
