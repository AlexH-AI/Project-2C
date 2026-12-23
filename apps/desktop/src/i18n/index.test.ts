import { KYC_CATEGORY_LABELS, KYC_FIELD_LABELS, KYC_LABELS } from '@p2c/ai';
import { DB_ERROR_CODES, DbError } from '@p2c/db';
import {
  CURRENCY_CODES,
  KYC_CATEGORIES,
  KYC_FIELDS,
  maxFee,
  maxTarget,
  type KycField,
} from '@p2c/domain';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  COUNT_SLOTS,
  currencyKey,
  errorMessage,
  fillSlots,
  formatMessage,
  joinParts,
  moneyCap,
  t,
  tableMore,
  tIn,
} from '.';
import { en } from './en';
import { setDataCurrency } from './language';
import { vi, type MessageKey } from './vi';

/**
 * Slots shown as given: text, or a number that is no count (a year, a version, a month). Only this
 * test reads them, to have each new slot sorted into one list or the other (DR6-66).
 */
const PLAIN_SLOTS: ReadonlySet<string> = new Set([
  'age',
  'amount',
  // What is cancelled beside what is issued, a count or an amount, written (B3).
  'cancelled',
  'code',
  'compact',
  // The currencies an interface goes with, named (`setup.language.enHelp`).
  'currencies',
  'currency',
  'customer',
  'date',
  // Days named, not counted: "Thứ Hai → Thứ Tư", Sundays "15, 22, 29" (`forecast.note.*`).
  'days',
  'defaults',
  'diff',
  'expected',
  'exported',
  'field',
  'fields',
  'file',
  // The data folder named by the startup page (review of PR 1348).
  'folder',
  'from',
  'fyp',
  'gate',
  'group',
  'issued',
  // A KPI tháng, written as an amount (`forecast.bar.kpi`, `forecast.pace.formula`).
  'kpi',
  'label',
  'limitMb',
  'mark',
  'max',
  'message',
  // ⌘ or Ctrl+ before a key (Mac-5a).
  'mod',
  'month',
  'model',
  'models',
  'name',
  'next',
  'note',
  'now',
  'number',
  'parts',
  'period',
  'plan',
  'provider',
  'quarter',
  'range',
  'read',
  'reasoning',
  'record',
  'role',
  'roles',
  'scope',
  'size',
  'stage',
  'status',
  'step',
  // The key store of the platform (Mac-5a).
  'store',
  'submitted',
  'supported',
  'table',
  'team',
  'text',
  'time',
  'to',
  'today',
  'trigger',
  'value',
  'values',
  'version',
  'weekday',
  'when',
  'where',
  'word',
  'year',
]);

describe('t', () => {
  it('fills in the {name} slots and leaves unknown ones', () => {
    expect(t('settings.demo.done', { date: '15/09/2026' })).toBe(
      'Đã nạp lại dữ liệu giả lập, neo ở ngày 15/09/2026.',
    );
    expect(t('settings.demo.done')).toBe('Đã nạp lại dữ liệu giả lập, neo ở ngày {date}.');
  });

  // F-19: only the params' own names fill a slot, never what every object inherits.
  it('leaves a slot whose name the params only inherit', () => {
    expect(t('settings.demo.done', { hasOwnProperty: 1 })).toBe(
      'Đã nạp lại dữ liệu giả lập, neo ở ngày {date}.',
    );
    expect(fillSlots('{toString} · {constructor} · {date}', { date: '15/09/2026' })).toBe(
      '{toString} · {constructor} · 15/09/2026',
    );
  });

  // R2-03: "4,528 lịch" next to "1,234 lịch", however the count was passed (ADR-0018 §4).
  it('groups the thousands of a count', () => {
    expect(t('appointments.summary', { total: 4528, met: 1234 })).toBe('4,528 lịch · 1,234 đã gặp');
    expect(t('customers.summary', { open: 12045, closed: 0 })).toBe(
      '12,045 KH đang mở · 0 đã đóng',
    );
    expect(t('appointments.year', { year: 2026 })).toBe('Lịch năm 2026');
  });

  // A message that names a shortcut or the key store reads the platform's own words, filled by
  // `t()` for every caller: none shows a bare "{mod}" or "{store}", in either language.
  it('fills the words of the platform in every message that has them', () => {
    const platform = /\{(?:mod|store)\}/;
    const keys = (Object.keys(vi) as MessageKey[]).filter(
      (key) => platform.test(JSON.stringify(vi[key])) || platform.test(JSON.stringify(en[key])),
    );
    expect(keys.length).toBeGreaterThanOrEqual(6);
    try {
      for (const language of ['vi', 'en'] as const) {
        setDataCurrency('VND', language);
        for (const key of keys) expect(t(key)).not.toMatch(platform);
      }
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('knows whether each slot holds a count', () => {
    const slots = new Set(
      [
        ...Object.values(vi)
          .join(' ')
          .matchAll(/\{(\w+)\}/g),
      ].map((m) => String(m[1])),
    );
    const unclassified = [...slots].filter(
      (slot) => !COUNT_SLOTS.has(slot) && !PLAIN_SLOTS.has(slot),
    );
    expect(unclassified).toEqual([]);
  });
});

// The setup of a new database speaks the language of its first step, before the data opens.
describe('tIn', () => {
  // English lacks no key since G-16a (`MISSING_EN` of en.test.ts): a key it lacks reads in
  // Vietnamese through a catalogue of three keys (startup.test.ts), not through the real one.
  it('reads a key in the language given, not the one of this run', () => {
    try {
      setDataCurrency('VND', 'en');
      expect(t('screen.reports')).toBe('Reports');
      expect(tIn('vi', 'screen.reports')).toBe('Báo cáo');
      setDataCurrency('VND', 'vi');
      expect(tIn('en', 'screen.reports')).toBe('Reports');
      expect(tIn('en', 'setup.file.otherCurrency', { file: 'USD', expected: 'VNĐ' })).toBe(
        'The file uses USD, not the currency you chose (VNĐ)',
      );
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });
});

// ADR-0018 §9: an English message with a count has a form for 1 and one for any other number.
describe('formatMessage', () => {
  const customers = { one: '{count} customer', other: '{count} customers' };

  it('picks the form by the count: one for 1, other for any other number', () => {
    expect(formatMessage(customers, { count: 1 })).toBe('1 customer');
    expect(formatMessage(customers, { count: 2 })).toBe('2 customers');
    expect(formatMessage(customers, { count: 0 })).toBe('0 customers');
    expect(formatMessage(customers, { count: 1204 })).toBe('1,204 customers');
  });

  it('goes by the slot that holds a count, whatever its name', () => {
    const open = {
      one: '{open} open customer in {year}',
      other: '{open} open customers in {year}',
    };
    expect(formatMessage(open, { year: 1, open: 3 })).toBe('3 open customers in 1');
    expect(formatMessage(open, { year: 2026, open: 1 })).toBe('1 open customer in 2026');
  });

  it('reads the other form without a count to go by', () => {
    expect(formatMessage(customers)).toBe('{count} customers');
    expect(formatMessage(customers, { total: 1 })).toBe('{count} customers');
    expect(formatMessage({ one: 'Year {year}', other: 'Years {year}' }, { year: 1 })).toBe(
      'Years 1',
    );
  });

  // A count passed as text is shown as passed and never picks `one` ('1' is not 1): "1 tokens".
  // So every caller passes the number and `fillSlots` writes it (review of PR 1293, T-437).
  it('gets the number of every count from its callers, never a formatted text', () => {
    const src = new URL('../', import.meta.url);
    // `count: formatNumber(n)`, or `const count = formatNumber(n)` passed on as `{ count }`.
    const slots = [...COUNT_SLOTS].join('|');
    const formatted = new RegExp(`\\b(?:(?:${slots}): *|const (?:${slots}) = )format\\w*\\(`);
    const callers = (readdirSync(src, { recursive: true }) as string[])
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .filter((file) => formatted.test(readFileSync(new URL(file, src), 'utf8')));
    expect(callers).toEqual([]);
  });

  it('fills the slots of a message with one form', () => {
    expect(formatMessage('Anchored on {date}.', { date: '15/09/2026' })).toBe(
      'Anchored on 15/09/2026.',
    );
    expect(formatMessage('Anchored on {date}.')).toBe('Anchored on {date}.');
  });
});

describe('the save warning', () => {
  // DR-52: a SQLite tool holding the file is the usual reason a save fails.
  it('names a program holding the file as the likely cause', () => {
    expect(t('storage.saveFailed')).toContain('file có thể đang mở trong chương trình khác');
  });
});

// The labels sent to the AI and written by the seed are the ones on screen (DR5-18).
describe('the KYC labels of @p2c/ai', () => {
  it('are the labels of the app, hạng mục and trường alike', () => {
    expect(KYC_CATEGORY_LABELS).toEqual(
      Object.fromEntries(KYC_CATEGORIES.map((code) => [code, vi[`kycCategory.${code}`]])),
    );
    expect(KYC_FIELD_LABELS).toEqual(
      Object.fromEntries(
        (Object.keys(KYC_FIELDS) as KycField[]).map((field) => [field, vi[`kycField.${field}`]]),
      ),
    );
  });

  // English G5 §7.1: the wording of en.ts wins, so a label changed there is changed here too.
  it.each([
    ['vi', vi, 'Tuổi'],
    ['en', en, 'Age'],
  ] as const)('are those of the app in the language of the call: %s', (language, messages, age) => {
    expect(KYC_LABELS[language]).toEqual({
      category: Object.fromEntries(
        KYC_CATEGORIES.map((code) => [code, messages[`kycCategory.${code}`]]),
      ),
      field: Object.fromEntries(
        (Object.keys(KYC_FIELDS) as KycField[]).map((field) => [
          field,
          messages[`kycField.${field}`],
        ]),
      ),
      // The birth year goes as an age, a label the app does not have (§7.2).
      age,
      yes: messages['kyc.yes'],
      no: messages['kyc.no'],
    });
  });
});

describe('joinParts', () => {
  it('joins with a dot, or an arrow', () => {
    expect(joinParts(['Nữ', '1991'])).toBe('Nữ · 1991');
    expect(joinParts(['N2', 'N1'], 'arrow')).toBe('N2 → N1');
    expect(joinParts([])).toBe('');
  });

  it('leaves out the parts not known', () => {
    expect(joinParts(['Hẹn lại', null, '', undefined, false, 'Gặp cùng TL'])).toBe(
      'Hẹn lại · Gặp cùng TL',
    );
  });
});

// One place picks the sentence of money with cents, by the decimals of the currency (review of
// PR 1303).
describe('currencyKey', () => {
  it('picks the sentence of money with cents for every currency but VND', () => {
    expect(CURRENCY_CODES.map((currency) => currencyKey('money.error.format', currency))).toEqual([
      'money.error.format',
      ...Array<string>(6).fill('money.error.format.cents'),
    ]);
  });

  it('goes by the currency of the data when none is given', () => {
    expect(currencyKey('money.placeholder')).toBe('money.placeholder');
    try {
      setDataCurrency('EUR', 'vi');
      expect(currencyKey('money.placeholder')).toBe('money.placeholder.cents');
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });
});

describe('errorMessage', () => {
  it('shows a command error by its code', () => {
    expect(errorMessage(new DbError('TEAM_HAS_MEMBERS'))).toBe(
      'Team còn nhân sự: chuyển hoặc xóa hết nhân sự trước khi xóa team.',
    );
    expect(errorMessage(new DbError('NAME_REQUIRED'))).toBe('Chưa nhập tên.');
  });

  // ADR-0018 §3, mockup #money "Quá trần phí": the cap of the data's currency, in its compact form,
  // "đồng" in Vietnamese as the mockup writes it (review of PR 1303).
  it('names the fee cap of the currency of the data', () => {
    expect(errorMessage(new DbError('AMOUNT_TOO_LARGE'))).toBe('Số tiền tối đa 100 tỷ đồng.');
    try {
      setDataCurrency('USD', 'vi');
      expect(errorMessage(new DbError('AMOUNT_TOO_LARGE'))).toBe('The maximum is $100 Bil.');
      setDataCurrency('VND', 'en');
      expect(errorMessage(new DbError('AMOUNT_TOO_LARGE'))).toBe('The maximum is 100 Bil VNĐ.');
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  // The cap of a KPI tháng, ten fees (`checkTargetAmount` of packages/db), named as the fee cap is
  // (T-536); the dialog of a team shows it through here. A thousand Bil is 1T (golden C17).
  it('names the cap of a KPI tháng in the currency of the data', () => {
    expect(errorMessage(new DbError('TARGET_TOO_LARGE'))).toBe('KPI tháng tối đa 1,000 tỷ đồng.');
    try {
      setDataCurrency('USD', 'vi');
      expect(errorMessage(new DbError('TARGET_TOO_LARGE'))).toBe(
        'The monthly target (KPI) is at most $1T.',
      );
      setDataCurrency('VND', 'en');
      expect(errorMessage(new DbError('TARGET_TOO_LARGE'))).toBe(
        'The monthly target (KPI) is at most 1T VNĐ.',
      );
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  // One rule for the command and its sentence: the caps of the domain (review of PR 1887,
  // GPT-1887-3).
  it.each(CURRENCY_CODES)('names the caps of the domain in %s', (currency) => {
    try {
      setDataCurrency(currency, 'vi');
      expect(moneyCap('AMOUNT_TOO_LARGE')).toBe(maxFee(currency));
      expect(moneyCap('TARGET_TOO_LARGE')).toBe(maxTarget(currency));
    } finally {
      setDataCurrency('VND', 'vi');
    }
  });

  it('fills in the parameters', () => {
    expect(errorMessage(new DbError('TEAM_NAME_TAKEN'), { name: 'Sao Mai' })).toBe(
      'Đã có team "Sao Mai".',
    );
  });

  // DR-64: the command knows the day it was blocked by; the dialog does not work it out again.
  it("fills in the error's own parameters, which win over the caller's", () => {
    const error = new DbError('TRANSITION_BEFORE_LATEST', { date: '23/01/2026' });
    expect(errorMessage(error)).toBe('Ngày chuyển trước ngày KH vào nhóm hiện tại (23/01/2026).');
    expect(errorMessage(error, { date: '25/08/2026' })).toBe(
      'Ngày chuyển trước ngày KH vào nhóm hiện tại (23/01/2026).',
    );
  });

  // Review of PR 1167: a met meeting after today, after the machine clock was set back (T-399).
  it('tells to check the machine clock when the meeting in the way is after today', () => {
    const blocked = (params: { date: string; afterToday?: number }) =>
      errorMessage(new DbError('TRANSITION_BEFORE_MEETING', params));

    expect(blocked({ date: '08/11/2026', afterToday: 1 })).toBe(
      'Đã ghi cuộc gặp Đã gặp ngày 08/11/2026, sau hôm nay của máy: không đổi nhóm vào ngày trước 08/11/2026. Kiểm lại ngày giờ của máy: đồng hồ có thể đã bị chỉnh lùi.',
    );
    expect(blocked({ date: '12/01/2026' })).toBe(
      'Đã ghi cuộc gặp Đã gặp ngày 12/01/2026, cuộc gặp đó ghi nhóm của KH ngày ấy: không đổi nhóm vào ngày trước 12/01/2026.',
    );
  });

  // F-12: a code the UI can show without its own text reads as the general error.
  it('has a message for every code a command can reject with in the UI', () => {
    // Shown by their own screens, never through `errorMessage`: the seed runs on an empty
    // database only, and opening or importing a file has its own messages (startup, backup).
    const ownMessage = [
      'SEED_DATABASE_NOT_EMPTY',
      'SCHEMA_TOO_NEW',
      'BACKUP_INVALID',
      'BACKUP_TOO_LARGE',
      'BACKUP_CURRENCY_MISMATCH',
    ];

    const missing = DB_ERROR_CODES.filter(
      (code) => !ownMessage.includes(code) && !Object.hasOwn(vi, `error.${code}`),
    );
    expect(missing).toEqual([]);
  });

  it('falls back to a general message for a code without text, or anything else', () => {
    const general = 'Chưa lưu được thay đổi. Dữ liệu không bị đổi.';
    expect(errorMessage(new DbError('SEED_DATABASE_NOT_EMPTY'))).toBe(general);
    expect(errorMessage(new Error('boom'))).toBe(general);
  });
});

describe('tableMore', () => {
  it('words the foot of a big table as the mockup does, thousands grouped', () => {
    const appointments = tableMore('appointments');
    expect(appointments.shown(100, 7071)).toBe('Đang hiện 100 / 7,071 lịch');
    expect(appointments.more(71)).toBe('Hiện thêm 71 lịch');
    expect(appointments.all(7071)).toBe('Đã hiện hết 7,071 lịch');
    expect(tableMore('customers').more(100)).toBe('Hiện thêm 100 khách hàng');
    expect(tableMore('people').all(120)).toBe('Đã hiện hết 120 người');
  });
});
