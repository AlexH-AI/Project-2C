import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { setDataCurrency } from '../i18n/language';
import { MoneyField } from './MoneyField';
import { amountRead, moneyRefusal, readMoney } from './money-view';

/** The field drawn with `value` typed, refused as the forms refuse it, with the help of 6d. */
function draw(value: string, help?: string) {
  const read = readMoney(value);
  return renderToStaticMarkup(
    <MoneyField
      label="Case size"
      value={value}
      onChange={() => undefined}
      refusal={value && !read.ok ? moneyRefusal(read, value) : undefined}
      hint={read.ok ? amountRead(read.amount) : undefined}
      help={help}
    />,
  );
}

/** Each text stands in the markup, in the order given. */
function expectInOrder(markup: string, ...texts: string[]) {
  const places = texts.map((text) => markup.indexOf(text));
  expect(places.filter((place) => place < 0)).toEqual([]);
  expect(places).toEqual(places.toSorted((one, other) => one - other));
}

/** The ids the field is described by, in the order they are read. */
const describedBy = (markup: string) =>
  (/aria-describedby="([^"]*)"/.exec(markup)?.[1] ?? '').split(' ');

/** The text of the element whose id is exactly `id`, or null when none has it. */
function textOf(markup: string, id: string) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`<(\\w+)[^>]* id="${escaped}"[^>]*>([^<]*)</\\1>`).exec(markup)?.[2] ?? null;
}

/** What the field says first of itself: the words of the first element describing it. */
const readFirst = (markup: string) => textOf(markup, describedBy(markup)[0] ?? '');

/** Runs `check` with the data in `currency`, then back to VND. */
function inCurrency(currency: 'EUR' | 'USD', check: () => void) {
  try {
    setDataCurrency(currency, 'vi');
    check();
  } finally {
    setDataCurrency('VND', 'vi');
  }
}

// Mockup ngon-ngu-tien-te.html #money: the currency at the end of the field, the ways of writing
// right under the sentence of the refusal, then the help of the field (6d).
describe('MoneyField', () => {
  it('ends with the currency, read first of its description', () => {
    expect(readFirst(draw(''))).toBe('VNĐ');
    expect(readFirst(draw('1,500,000.00'))).toBe('VNĐ');
  });

  it('offers the ways of writing under the sentence, above the help', () => {
    const markup = draw('1,500,000.00', 'Số này vào Forecast của ngày hẹn.');
    expectInOrder(
      markup,
      'Số tiền VNĐ không có số lẻ.',
      'aria-label="Có phải là:"',
      'Số này vào Forecast của ngày hẹn.',
    );
    expect(markup).toContain('aria-label="Điền 1,500,000 = 1,500,000 VNĐ"');
  });

  it('says nothing of EUR in VND', () => {
    expect(draw('')).not.toContain('separates thousands');
  });

  // Mockup #eur, "A · Luôn hiện dưới ô": the line under every money field in EUR, typed in or not.
  it('says how to type an amount in EUR, under the field, empty or typed in', () => {
    inCurrency('EUR', () => {
      const guide =
        '&quot;,&quot; separates thousands, &quot;.&quot; is the decimal point: 1,500.00';
      expect(draw('')).toContain(guide);
      expect(readFirst(draw(''))).toBe('EUR');
      const markup = draw('1.500');
      expectInOrder(markup, guide, '€1.50', 'aria-label="If you meant €1,500.00:"');
      expect(markup).toContain('aria-label="Fill in 1,500 = €1,500.00"');
      expect(describedBy(markup)).toHaveLength(3);
    });
  });

  it('has no such line in another currency with cents', () => {
    inCurrency('USD', () => {
      const markup = draw('1.500');
      expect(markup).not.toContain('separates thousands');
      expect(markup).not.toContain('If you meant');
      expect(readFirst(markup)).toBe('USD');
    });
  });
});
