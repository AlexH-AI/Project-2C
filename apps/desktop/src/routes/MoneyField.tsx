import { useRef, type ComponentProps } from 'react';
import { TextField } from '@p2c/ui';
import { t } from '../i18n';
import { dataCurrency } from '../i18n/language';
import { FOCUS } from './classes';
import {
  currencyName,
  meantOffer,
  moneyGuide,
  moneyPlaceholder,
  type FieldRefusal,
} from './money-view';

// It wraps between what it fills in and what that reads as in a narrow column (review of PR 1887).
const SUGGESTION = `inline-flex cursor-pointer flex-wrap items-center gap-1.5 rounded-control border border-accent px-2 py-0.5 font-semibold text-accent hover:bg-accent-soft ${FOCUS}`;

/**
 * A money field (mockup ngon-ngu-tien-te.html #money): the example of how to type an amount when
 * empty, the currency at its end, the sentence of a refusal, and right under it the ways of writing
 * that read, each a button that fills the field (Q11); the app never fills one itself. In EUR a line
 * under the field says how the app reads the two marks, and beside `1.500`, read €1.50, the field
 * offers `1,500` (mockup #eur). What the field reads (`hint`) and what is refused (`refusal`, from
 * `moneyRefusal`) come from the form.
 */
export function MoneyField({
  refusal,
  onChange,
  ...field
}: Omit<ComponentProps<typeof TextField>, 'error' | 'placeholder' | 'unit' | 'guide' | 'offers'> & {
  refusal?: FieldRefusal;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The button goes once the field reads: the focus goes back to the field it filled.
  const fill = (text: string) => {
    onChange(text);
    box.current?.querySelector('input')?.focus();
  };
  const offer = refusal ?? meantOffer(field.value);
  const offered = offer?.suggestions ?? [];
  return (
    <div ref={box}>
      <TextField
        {...field}
        onChange={onChange}
        error={refusal?.message}
        placeholder={moneyPlaceholder()}
        unit={currencyName(dataCurrency())}
        guide={moneyGuide()}
        offers={
          offered.length > 0 && (
            <div
              role="group"
              aria-label={offer?.lead}
              className="flex flex-wrap items-center gap-1.5 text-xs text-fg-2 tabular-nums"
            >
              <span aria-hidden="true">{offer?.lead}</span>
              {offered.map((suggestion) => (
                <button
                  key={suggestion.text}
                  type="button"
                  className={SUGGESTION}
                  aria-label={suggestion.label}
                  onClick={() => fill(suggestion.text)}
                >
                  {suggestion.text}{' '}
                  <span className="font-normal text-fg-2">
                    {t('sep.equals')} {suggestion.read}
                  </span>
                </button>
              ))}
            </div>
          )
        }
      />
    </div>
  );
}
