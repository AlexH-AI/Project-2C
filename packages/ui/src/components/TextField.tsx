import { useId, type ReactNode } from 'react';
import { ErrorMark, Mark } from './FieldMarks';
import { describedBy as describedByAll, fieldNotes, type FieldNote } from './field-notes';

interface TextFieldProps {
  /** Words, or words with a part in bold (the word to type of 10c / 11i). */
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  /** Shown under the field and read as its description. */
  error?: string;
  /**
   * What the app understood from the text (mockup `.read`), shown under the field and read as its
   * description while there is no error.
   */
  hint?: string;
  /**
   * How to fill the field in (mockup 6d), shown last under it whatever was typed, and read as part
   * of its description.
   */
  help?: string;
  /** The id of a line outside the field that describes it too, read before the lines under it. */
  describedBy?: string;
  /** Marks the label with *; the command, not the browser, rejects an empty value. */
  required?: boolean;
  /** Shown but not changeable (mockup `.input.locked`: a dashed edge, no fill). */
  disabled?: boolean;
  /** Also marks the field for `Dialog`, which focuses it once open. */
  autoFocus?: boolean;
  /** A multi-line box of this many rows instead of a one-line input. */
  rows?: number;
  /** Shown in the empty field (mockup `.input.placeholder`). */
  placeholder?: string;
  /** `password` hides what is typed or pasted, as for a secret; one-line fields only. */
  type?: 'text' | 'password';
  /** Off for what is no words, such as a key. */
  spellCheck?: boolean;
  /**
   * Written at the end of a one-line field, not part of what is typed: the currency of a money field
   * (mockup ngon-ngu-tien-te.html #money). Read first of its description.
   */
  unit?: string;
  /**
   * How the field reads what is typed, right under it whatever was typed, before its error or what
   * the app read: the line of a money field in EUR (mockup #eur). Read as part of its description.
   */
  guide?: string;
  /**
   * Under the error or what the app read, before the help: the ways of writing a money field offers
   * (mockup #money), each a button.
   */
  offers?: ReactNode;
  /**
   * The field stands straight on a card, not in a dialog: its error is on a fill of its own colour
   * (`label-fill`), as the red sentences of a card are, since bare it reads under 4.5:1 over the
   * brightest glass of macOS (DS-95).
   */
  onCard?: boolean;
}

const NOTE_CLASS = {
  error: 'text-xs text-danger',
  read: 'text-xs text-fg-2 tabular-nums',
  help: 'text-xs text-fg-3',
} as const satisfies Record<FieldNote['tone'], string>;

/** The error of a field on a card: a block of the fill as wide as its words, the app's `RED_BLOCK`. */
const CARD_ERROR = `${NOTE_CLASS.error} label-fill w-fit rounded-field px-2 py-1`;

/**
 * Labelled text input (mockup components.html 02), one line unless `rows` is set, with its error,
 * marked as one by more than its colour, or what the app read, and its help under it. Its edge and
 * what shows it is typed in are those of the system (theme.css `field`). A money field adds its
 * currency at the end, how it reads what is typed, and the ways of writing it offers between the
 * error and the help (mockup ngon-ngu-tien-te.html #money, #eur).
 */
export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  help,
  describedBy,
  required,
  disabled,
  autoFocus,
  rows,
  placeholder,
  type,
  spellCheck,
  unit,
  guide,
  offers,
  onCard,
}: TextFieldProps) {
  const id = useId();
  const { notes, describedBy: lines } = fieldNotes(id, { error, hint, help });
  const Input = rows ? 'textarea' : 'input';
  const end = unit && !rows ? `${id}-unit` : undefined;
  const guideId = guide ? `${id}-guide` : undefined;
  const own = [end, guideId, lines].filter(Boolean).join(' ') || undefined;
  const note = ({ id: noteId, tone, text }: FieldNote) => (
    <span
      key={tone}
      id={noteId}
      className={tone === 'error' && onCard ? CARD_ERROR : NOTE_CLASS[tone]}
    >
      {tone === 'error' && <ErrorMark />}
      {text}
    </span>
  );
  const input = (
    <Input
      id={id}
      rows={rows}
      type={rows ? undefined : type}
      spellCheck={spellCheck}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      aria-required={required}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedByAll(describedBy, own)}
      disabled={disabled}
      autoFocus={autoFocus}
      data-autofocus={autoFocus || undefined}
      autoComplete="off"
      className={`field min-h-9 rounded-field py-1.5 ${end ? 'w-full pr-9.5 pl-2.75' : 'px-2.75'}`}
    />
  );
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="field-label">
        {label}
        {required && (
          <span aria-hidden="true" className="text-accent">
            {' *'}
          </span>
        )}
      </label>
      {end ? (
        <div className="relative">
          {input}
          <span
            id={end}
            className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-fg-3"
          >
            {unit}
          </span>
        </div>
      ) : (
        input
      )}
      {guide && (
        <p
          id={guideId}
          className="m-0 flex items-baseline gap-2 rounded-control-sm bg-info/11 px-2.5 py-1.75 text-xs text-fg-2 inset-ring inset-ring-info/34"
        >
          <Mark of="info" stroke={2} className="size-3.25 shrink-0 self-center text-info" />
          {guide}
        </p>
      )}
      {notes.filter((each) => each.tone !== 'help').map(note)}
      {offers}
      {notes.filter((each) => each.tone === 'help').map(note)}
    </div>
  );
}
