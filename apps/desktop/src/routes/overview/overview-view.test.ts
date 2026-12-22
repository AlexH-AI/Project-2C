import {
  appointmentCounts,
  calendarDate,
  customPeriod,
  periodOf,
  type Appointment,
  type CalendarDate,
  type MetricsData,
  type Period,
  type Scope,
} from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENTS,
  APPOINTMENTS_B,
  GOLDEN_B_CASES,
  MTD_VIEWING_DATE,
  PEOPLE,
  POLICIES,
  POLICY_ROWS_B,
  STAGE_TRANSITIONS,
  STAGE_TRANSITIONS_B,
  TEAMS,
} from '../../../../../packages/domain/src/golden/metrics.fixture';
import { setDataCurrency } from '../../i18n/language';
import { dayRange } from '../date-range';
import { forecastToday } from '../reports/forecast-workbook';
import { openReportAt, reportOpened, reportPeriod, reportRows } from '../reports/reports-view';
import {
  KPI_STEP,
  comparedText,
  dayParts,
  dayText,
  isBlankData,
  kpiText,
  kpiTiles,
  monthMark,
  overviewViewing,
  periodFlag,
  periodLongName,
  strongParts,
  viewingLine,
  viewingText,
  type KpiTile,
} from './overview-view';

const GOLDEN: MetricsData = {
  people: PEOPLE,
  policies: POLICIES,
  appointments: APPOINTMENTS,
  transitions: STAGE_TRANSITIONS,
};
const EMPTY: MetricsData = { people: [], policies: [], appointments: [], transitions: [] };
/** Golden B (`chi-so.md` §4): the final state, the policy deleted after it was cancelled left out. */
const GOLDEN_B: MetricsData = {
  people: PEOPLE,
  policies: POLICY_ROWS_B.filter((row) => !row.deleted).map((row) => row.policy),
  appointments: APPOINTMENTS_B,
  transitions: STAGE_TRANSITIONS_B,
};
/**
 * `data` with one record years before, a move that counts nowhere: the days a period is compared
 * with then have data, whatever they hold (T-659).
 */
const recorded = (data: MetricsData): MetricsData => ({
  ...data,
  transitions: [
    {
      id: 'tr-first',
      customerId: 'kh-first',
      from: 'N4',
      to: 'N3',
      date: calendarDate(1990, 1, 1),
      appointmentId: null,
    },
    ...data.transitions,
  ],
});
/** After every day of golden B: each of its periods is counted whole. */
const AFTER_B = calendarDate(2028, 3, 15);
const ALL: Scope = { kind: 'all' };
const d = calendarDate;

/** The six tiles and Doanh số for the period and scope of a golden B row. */
function tilesOfB(id: string) {
  const golden = GOLDEN_B_CASES.find((row) => row.id === id)!;
  return byKey(kpiTiles(recorded(GOLDEN_B), golden.period, golden.scope, AFTER_B));
}

/** A tile with its number as the card writes it: `kpiText` of its kind and amount. */
const written = (tile: KpiTile) => ({ ...tile, ...kpiText(tile.kind, tile.amount) });

const byKey = (tiles: readonly KpiTile[]) =>
  Object.fromEntries(tiles.map((tile) => [tile.key, written(tile)]));

let made = 0;
/** `rf` cuộc gặp chuyển RF and `issued` issued policies of one RM, all on `day`. */
function closing(day: CalendarDate, rf: number, issued: number): MetricsData {
  const appointments = Array.from(
    { length: rf },
    () =>
      ({
        id: `rf-${++made}`,
        customerId: 'kh',
        rmId: 're-an',
        date: day,
        status: 'MET',
      }) as Appointment,
  );
  return {
    people: PEOPLE,
    appointments,
    transitions: appointments.map((a) => ({
      id: `tr-${a.id}`,
      customerId: 'kh',
      appointmentId: a.id,
      from: 'N3',
      to: 'N2',
      date: day,
    })),
    policies: Array.from({ length: issued }, () => ({
      id: `hd-${++made}`,
      customerId: 'kh',
      rmId: 're-an',
      submittedDate: day,
      submittedFyp: 1_000_000,
      issuedDate: day,
      issuedFyp: 1_000_000,
      cancelledDate: null,
    })),
  };
}

const together = (a: MetricsData, b: MetricsData): MetricsData => ({
  people: a.people,
  appointments: [...a.appointments, ...b.appointments],
  transitions: [...a.transitions, ...b.transitions],
  policies: [...a.policies, ...b.policies],
});

describe('kpiTiles', () => {
  it('matches the worked example of spec §4.2: month to date on 15/01/2027 (G18)', () => {
    const tiles = byKey(
      kpiTiles(GOLDEN, periodOf('month', MTD_VIEWING_DATE), ALL, MTD_VIEWING_DATE),
    );
    const compared = 'so với 01/12 – 15/12/2026';

    expect(tiles.rf).toMatchObject({
      value: '3',
      kind: 'count',
      amount: 3,
      delta: { tone: 'good', text: '▲ 3' },
      note: compared,
    });
    expect(tiles.submitted).toMatchObject({ value: '2', delta: { text: '▲ 2' }, note: compared });
    expect(tiles.caseSize).toMatchObject({
      value: '400',
      unit: 'tr',
      unitSpaced: true,
      kind: 'money',
      amount: 400_000_000,
      delta: { text: '▲ 400 tr' },
    });
    expect(tiles.net).toMatchObject({ value: '2', delta: { text: '▲ 2' } });
    expect(tiles.revenue).toMatchObject({ value: '900', unit: 'tr', delta: { text: '▲ 900 tr' } });
    expect(tiles.closeRate).toMatchObject({
      value: '66.7',
      unit: '%',
      unitSpaced: false,
      kind: 'percent',
      amount: 200 / 3,
      delta: null,
      note: '— kỳ trước 0 RF, không so',
      formula: '2 HĐ phát hành ÷ 3 RF',
    });
  });

  it('an ended month compares with the whole month before, down and "—" for 0 RF (G16 vs G09)', () => {
    const tiles = byKey(kpiTiles(GOLDEN, periodOf('month', d(2027, 2, 1)), ALL, d(2027, 3, 15)));

    expect(tiles.rf).toMatchObject({
      value: '0',
      delta: { tone: 'bad', text: '▼ 5' },
      note: 'so với cả Tháng 01/2027',
    });
    expect(tiles.caseSize).toMatchObject({ value: '0', unit: 'VNĐ', delta: { text: '▼ 1.9 tỷ' } });
    expect(tiles.net).toMatchObject({ value: '1', delta: { text: '▼ 4' } });
    // No RF, no rate: "—", but the division is still written, to show why (mockup #tiles).
    expect(tiles.closeRate).toMatchObject({
      value: '—',
      unit: '',
      kind: 'percent',
      amount: null,
      delta: null,
      note: '0 RF trong kỳ · không so',
      formula: '1 HĐ phát hành ÷ 0 RF',
    });
  });

  it('G27: Tổng số HĐ, Tỷ lệ hủy, Doanh số with their formulas; a tile for what each counts', () => {
    const tiles = tilesOfB('G27');
    const compared = 'so với cả Tuần 03/01 – 09/01/2028';

    expect(tiles.revenue).toMatchObject({
      value: '1',
      unit: 'tỷ',
      negative: false,
      formula: 'FYP phát hành 1.3 tỷ − FYP hủy 300 tr',
      delta: { tone: 'good', text: '▲ 520 tr' },
      note: compared,
    });
    expect(tiles.net).toMatchObject({
      value: '2',
      kind: 'count',
      negative: false,
      formula: '4 phát hành − 2 hủy',
      delta: { tone: 'same', text: '=' },
      note: compared,
    });
    expect(tiles.cancelRate).toMatchObject({
      label: 'Tỷ lệ hủy',
      value: '50',
      unit: '%',
      kind: 'percent',
      amount: 50,
      formula: '2 hủy ÷ 4 phát hành',
      // 0% the week before: a rise of the cancel rate is for the worse.
      delta: { tone: 'bad', text: '▲ 50 điểm %' },
      note: compared,
    });
    expect(tiles.closeRate).toMatchObject({
      label: 'Tỷ lệ chốt',
      value: '400',
      formula: '4 HĐ phát hành ÷ 1 RF',
      delta: { tone: 'good', text: '▲ 333.3 điểm %' },
    });
    expect(tiles.rf).toMatchObject({ value: '1', formula: 'từ 1 buổi đã gặp' });
    expect(tiles.submitted).toMatchObject({ value: '2', formula: 'HĐ có ngày nộp trong kỳ' });
    expect(tiles.caseSize).toMatchObject({ value: '650', unit: 'tr', formula: 'FYP nộp của 2 HĐ' });
  });

  it('G28: more cancelled than issued: a cancel rate over 100%, Tổng số HĐ and Doanh số below 0', () => {
    const tiles = tilesOfB('G28');

    expect(tiles.cancelRate).toMatchObject({
      value: '200',
      unit: '%',
      formula: '2 hủy ÷ 1 phát hành',
      delta: { tone: 'bad', text: '▲ 150 điểm %' },
    });
    expect(tiles.net).toMatchObject({
      value: '-1',
      amount: -1,
      negative: true,
      formula: '1 phát hành − 2 hủy',
      delta: { tone: 'bad', text: '▼ 3' },
    });
    expect(tiles.revenue).toMatchObject({
      value: '-530',
      unit: 'tr',
      negative: true,
      formula: 'FYP phát hành 250 tr − FYP hủy 780 tr',
      delta: { tone: 'bad', text: '▼ 1.53 tỷ' },
    });
  });

  it('G24: cancelled, none issued: "—" with its division and "không so"; below 0 in red', () => {
    const tiles = tilesOfB('G24');

    expect(tiles.cancelRate).toMatchObject({
      value: '—',
      amount: null,
      formula: '1 hủy ÷ 0 phát hành',
      delta: null,
      note: '0 HĐ phát hành trong kỳ · không so',
    });
    expect(tiles.closeRate).toMatchObject({ value: '—', formula: '0 HĐ phát hành ÷ 0 RF' });
    expect(tiles.net).toMatchObject({
      value: '-1',
      negative: true,
      formula: '0 phát hành − 1 hủy',
    });
    expect(tiles.revenue).toMatchObject({ value: '-200', unit: 'tr', negative: true });
    expect(tiles.rf).toMatchObject({ value: '0', negative: false, formula: 'từ 0 buổi đã gặp' });
  });

  it('a cancel rate is not compared when the period before had none issued (G23)', () => {
    expect(tilesOfB('G23').cancelRate).toMatchObject({
      value: '0',
      formula: '0 hủy ÷ 1 phát hành',
      delta: null,
      note: '— kỳ trước 0 HĐ phát hành, không so',
    });
  });

  it('a fall of the cancel rate is for the better: green (G37 against G32)', () => {
    expect(tilesOfB('G37').cancelRate).toMatchObject({
      value: '0',
      delta: { tone: 'good', text: '▼ 50 điểm %' },
      note: 'so với cả Tháng 01/2028',
    });
  });

  it('on the last day of a month compares the same number of days (spec §4.2 C10)', () => {
    const submittedOn31March = {
      ...EMPTY,
      policies: [
        {
          id: 'hd-31-03',
          customerId: 'kh-01',
          rmId: 're-an',
          submittedDate: d(2027, 3, 31),
          submittedFyp: 100_000_000,
          issuedDate: null,
          issuedFyp: null,
          cancelledDate: null,
        },
      ],
    };
    const today = d(2027, 4, 30);
    const tiles = byKey(
      kpiTiles(recorded(submittedOn31March), periodOf('month', today), ALL, today),
    );
    const compared = 'so với 01/03 – 30/03';

    expect(tiles.submitted).toMatchObject({ value: '0', delta: { text: '=' }, note: compared });
    expect(tiles.caseSize).toMatchObject({ value: '0', delta: { text: '=' }, note: compared });
  });

  it('sets K beside the number, a longer unit after a space (ADR-0018 §4, Q5)', () => {
    const today = d(2027, 3, 15);
    const submitted = (id: string, submittedFyp: number) => ({
      id,
      customerId: 'kh-01',
      rmId: 're-an',
      submittedDate: today,
      submittedFyp,
      issuedDate: null,
      issuedFyp: null,
      cancelledDate: null,
    });
    const tiles = (fyp: number) =>
      byKey(
        kpiTiles(
          recorded({ ...EMPTY, policies: [submitted('hd', fyp)] }),
          periodOf('month', today),
          ALL,
          today,
        ),
      );

    expect(tiles(500_000).caseSize).toMatchObject({
      value: '500',
      unit: 'K',
      unitSpaced: false,
      delta: { text: '▲ 500K' },
    });
    expect(tiles(950).caseSize).toMatchObject({ value: '950', unit: 'VNĐ', unitSpaced: true });
    expect(tiles(1_250_000_000).caseSize).toMatchObject({ value: '1.25', unit: 'tỷ' });
  });

  it('the close rate changes in percentage points (G20 vs G19)', () => {
    const year = periodOf('year', d(2027, 1, 1));
    const tiles = byKey(kpiTiles(recorded(GOLDEN), year, ALL, d(2028, 1, 10)));

    expect(tiles.closeRate).toMatchObject({
      value: '120',
      delta: { tone: 'good', text: '▲ 120 điểm %' },
      note: 'so với cả Năm 2026',
      formula: '6 HĐ phát hành ÷ 5 RF',
    });
  });

  it('lists Doanh số, then the six tiles in the order of the screen (mockup tong-quan.html #tiles)', () => {
    const tiles = kpiTiles(GOLDEN, periodOf('month', MTD_VIEWING_DATE), ALL, MTD_VIEWING_DATE);
    expect(tiles.map((tile) => [tile.key, tile.label])).toEqual([
      ['revenue', 'Doanh số'],
      ['net', 'Tổng số HĐ'],
      ['cancelRate', 'Tỷ lệ hủy'],
      ['closeRate', 'Tỷ lệ chốt'],
      ['rf', 'Chuyển RF'],
      ['submitted', 'HĐ nộp'],
      ['caseSize', 'Case size'],
    ]);
  });

  it('names the one-day window before with its year only when it is another year', () => {
    const note = (kind: 'day' | 'month', today: CalendarDate) =>
      kpiTiles(recorded(EMPTY), periodOf(kind, today), ALL, today)[1]!.note;
    expect(note('month', d(2027, 1, 1))).toBe('so với 01/12/2026');
    expect(note('day', d(2027, 1, 1))).toBe('so với 31/12/2026');
    expect(note('month', d(2027, 2, 1))).toBe('so với 01/01');
  });

  it('a close rate that moved less than 0.05 point reads "=", not "▲ 0 điểm %"', () => {
    // 1 ÷ 46 RF = 2.17% against 1 ÷ 45 RF = 2.22%: -0.048 point.
    const data = together(closing(d(2027, 1, 10), 45, 1), closing(d(2027, 2, 10), 46, 1));
    const february = periodOf('month', d(2027, 2, 1));
    const tiles = byKey(kpiTiles(recorded(data), february, ALL, d(2027, 3, 15)));
    expect(tiles.closeRate).toMatchObject({ value: '2.2', delta: { tone: 'same', text: '=' } });
  });

  it('writes a number of "Đếm" as a tile writes one at rest, its unit that of the number (VA7b)', () => {
    expect(kpiText('money', 1_030_000_000)).toEqual({
      value: '1.03',
      unit: 'tỷ',
      unitSpaced: true,
    });
    expect(kpiText('money', 761_000_000)).toEqual({ value: '761', unit: 'tr', unitSpaced: true });
    expect(kpiText('count', 1_204)).toEqual({ value: '1,204', unit: '', unitSpaced: false });
    // Below 0, "-" first (ADR-0018): Tổng số HĐ, and every frame of it on its way there.
    expect(kpiText('count', -1_204)).toEqual({ value: '-1,204', unit: '', unitSpaced: false });
    expect(kpiText('money', -530_000_000)).toEqual({ value: '-530', unit: 'tr', unitSpaced: true });
    expect(kpiText('percent', 58.3)).toEqual({ value: '58.3', unit: '%', unitSpaced: false });
    expect(kpiText('percent', null)).toEqual({ value: '—', unit: '', unitSpaced: false });
    expect(KPI_STEP).toEqual({ count: 'whole', money: 'sig3', percent: 'tenth' });
  });

  it('no change reads "="', () => {
    const year = periodOf('year', d(2000, 1, 1));
    const tiles = byKey(kpiTiles(recorded(EMPTY), year, ALL, d(2026, 10, 15)));

    expect(tiles.submitted).toMatchObject({ value: '0', delta: { tone: 'same', text: '=' } });
    expect(tiles.caseSize).toMatchObject({ value: '0', unit: 'VNĐ', delta: { text: '=' } });
  });

  it('gives the reason a KPI is not compared', () => {
    const today = d(2027, 1, 13);
    const custom = byKey(kpiTiles(GOLDEN, customPeriod(d(2027, 1, 5), d(2027, 1, 20)), ALL, today));
    const future = byKey(kpiTiles(GOLDEN, periodOf('month', d(2027, 2, 1)), ALL, today));
    const outOfRange = byKey(kpiTiles(EMPTY, periodOf('year', d(1900, 1, 1)), ALL, today));

    expect(custom.rf).toMatchObject({ delta: null, note: 'Kỳ Tùy chọn không so với kỳ trước' });
    const customRate = byKey(
      kpiTiles(
        closing(d(2027, 1, 8), 2, 1),
        customPeriod(d(2027, 1, 5), d(2027, 1, 20)),
        ALL,
        today,
      ),
    );
    expect(customRate.closeRate).toMatchObject({
      value: '50',
      delta: null,
      note: 'Kỳ Tùy chọn không so với kỳ trước',
    });
    expect(future.rf).toMatchObject({ value: '—', delta: null, note: 'kỳ chưa bắt đầu' });
    expect(future.closeRate).toMatchObject({ value: '—', note: 'kỳ chưa bắt đầu', formula: null });
    expect(outOfRange.submitted).toMatchObject({
      value: '0',
      delta: null,
      note: 'kỳ trước ngoài miền 1900–2100 · không so',
    });
  });

  it('is not compared while the days before start before the first record, as Báo cáo says it (T-659)', () => {
    const today = d(2026, 12, 22);
    const year = periodOf('year', today);
    const noData = 'Không so với kỳ trước: chưa có dữ liệu của kỳ đó';
    // Records from `first` on, both rates with something to divide by in either year.
    const from = (first: CalendarDate) =>
      together(closing(first, 2, 1), closing(d(2026, 6, 1), 3, 2));

    // One day after 01/01/2025, the first of the days compared: that window is not whole.
    const tiles = kpiTiles(from(d(2025, 1, 2)), year, ALL, today);
    expect(tiles.map(({ key, delta, note }) => [key, delta, note])).toEqual(
      ['revenue', 'net', 'cancelRate', 'closeRate', 'rf', 'submitted', 'caseSize'].map((key) => [
        key,
        null,
        noData,
      ]),
    );
    // The numbers themselves stay, how they are worked out too.
    expect(byKey(tiles).closeRate).toMatchObject({
      value: '66.7',
      formula: '2 HĐ phát hành ÷ 3 RF',
    });

    // From the very day of the first record on, it is compared.
    const whole = kpiTiles(from(d(2025, 1, 1)), year, ALL, today);
    expect(whole[0].note).toBe('so với 01/01 – 22/12/2025, cùng ngày tháng của năm trước');
    expect(whole.map((tile) => tile.delta?.text)).toEqual([
      '▲ 1 tr',
      '▲ 1',
      '=',
      '▲ 16.7 điểm %',
      '▲ 1',
      '▲ 1',
      '▲ 1 tr',
    ]);
  });

  it('counts the first record of any scope, and says no data before a rate of "—" (T-659)', () => {
    const today = d(2026, 12, 22);
    const month = periodOf('month', today);
    const elsewhere = closing(d(2026, 10, 5), 1, 1);
    const other: Scope = { kind: 'rm', rmId: 're-chi' };
    // An RM with no record of their own is compared: the app had data of the month before.
    expect(byKey(kpiTiles(elsewhere, month, other, today)).rf).toMatchObject({
      delta: { text: '=' },
      note: 'so với 01/11 – 22/11',
    });
    // Nothing to divide by in the period either: the days before are what is missing first.
    const late = byKey(kpiTiles(EMPTY, month, ALL, today));
    expect([late.closeRate, late.cancelRate]).toMatchObject([
      { value: '—', note: 'Không so với kỳ trước: chưa có dữ liệu của kỳ đó' },
      { value: '—', note: 'Không so với kỳ trước: chưa có dữ liệu của kỳ đó' },
    ]);
  });

  it('a custom period not started yet says so, not that custom is never compared (mockup 1e)', () => {
    const tiles = kpiTiles(
      GOLDEN,
      customPeriod(d(2026, 11, 1), d(2026, 11, 15)),
      ALL,
      d(2026, 10, 15),
    );

    for (const tile of tiles) {
      expect(written(tile)).toMatchObject({ value: '—', delta: null, note: 'kỳ chưa bắt đầu' });
    }
  });
});

describe('viewingText ("Đang xem")', () => {
  it('a month in progress is MTD, with the days counted', () => {
    const viewing = viewingText(
      { period: periodOf('month', MTD_VIEWING_DATE), scope: ALL },
      MTD_VIEWING_DATE,
      PEOPLE,
      TEAMS,
    );

    expect(viewing).toEqual({
      period: 'Tháng 01/2027',
      mtd: true,
      range: '01/01 – 15/01/2027',
      scope: 'Toàn bộ',
    });
  });

  it('the last day of the month is still MTD (spec §4.2 C02)', () => {
    const today = d(2027, 3, 31);
    const viewing = viewingText(
      { period: periodOf('month', today), scope: ALL },
      today,
      PEOPLE,
      TEAMS,
    );

    expect(viewing).toMatchObject({ mtd: true, range: '01/03 – 31/03/2027' });
  });

  it('the first day of the month counts that one day, written once', () => {
    const today = d(2027, 4, 1);
    const viewing = viewingText(
      { period: periodOf('month', today), scope: ALL },
      today,
      PEOPLE,
      TEAMS,
    );

    expect(viewing).toMatchObject({ period: 'Tháng 04/2027', mtd: true, range: '01/04/2027' });
  });

  it('names the RM or the team picked, as every screen does; an ended year has no range', () => {
    const year = periodOf('year', d(2026, 1, 1));
    const rm = viewingText(
      { period: year, scope: { kind: 'rm', rmId: 're-an' } },
      d(2027, 1, 5),
      PEOPLE,
      TEAMS,
    );
    const team = viewingText(
      { period: year, scope: { kind: 'team', teamId: 'team-a' } },
      d(2027, 1, 5),
      PEOPLE,
      TEAMS,
    );

    expect(rm).toEqual({ period: 'Năm 2026', mtd: false, range: null, scope: 'RM An' });
    expect(team.scope).toBe(`Team ${TEAMS[0]!.name}`);
  });
});

describe('overviewViewing (the line under the name of Tổng quan, mockup tong-quan.html)', () => {
  const today = d(2026, 11, 10);
  const line = (period: Period, scope: Scope = ALL) =>
    viewingLine(overviewViewing({ period, scope }, today, PEOPLE, TEAMS));

  it('a month in progress keeps its days counted, MTD', () => {
    expect(line(periodOf('month', today))).toBe(
      'Tháng 11/2026 · 01/11 – 10/11/2026 (MTD) · Toàn bộ',
    );
  });

  it('another period in progress is named by what it is, counted to today', () => {
    expect(line(periodOf('week', today))).toBe(
      'Tuần 09/11 – 15/11/2026 · tới hôm nay 10/11 · Toàn bộ',
    );
    expect(line(periodOf('year', today))).toBe('Năm 2026 · tới hôm nay 10/11 · Toàn bộ');
    expect(line(periodOf('day', today), { kind: 'rm', rmId: 're-an' })).toBe(
      'Thứ Ba 10/11/2026 · hôm nay · RM An',
    );
  });

  it('one over, or not started, says so', () => {
    expect(line(periodOf('month', d(2026, 10, 1)))).toBe('Tháng 10/2026 · kỳ đã qua · Toàn bộ');
    expect(line(periodOf('week', d(2026, 11, 2)))).toBe(
      'Tuần 02/11 – 08/11/2026 · kỳ đã qua · Toàn bộ',
    );
    expect(line(periodOf('month', d(2026, 12, 1)))).toBe('Tháng 12/2026 · chưa bắt đầu · Toàn bộ');
  });
});

// G-07: in English the line names the month where there is room (mockup ngon-ngu-tien-te.html
// `#english`, golden so-va-tien-te.md §7); the Excel file keeps the days counted in numbers.
describe('the line under the name of a screen, in English', () => {
  const today = d(2026, 11, 10);
  function inEnglish<T>(read: () => T): T {
    try {
      setDataCurrency('VND', 'en');
      return read();
    } finally {
      setDataCurrency('VND', 'vi');
    }
  }
  const line = (period: Period, scope: Scope = ALL) =>
    inEnglish(() => viewingLine(overviewViewing({ period, scope }, today, PEOPLE, TEAMS)));

  it('names the month and the days counted on Tổng quan', () => {
    expect(line(periodOf('month', today))).toBe('November 2026 · 1 – 10 Nov 2026 (MTD) · All');
    expect(line(periodOf('week', today))).toBe('Week 9 – 15 Nov 2026 · to today, 10 Nov · All');
    expect(line(periodOf('year', today))).toBe('2026 · to today, 10 Nov · All');
    expect(line(periodOf('day', today), { kind: 'rm', rmId: 're-an' })).toBe(
      'Tue 10 Nov 2026 · today · RM An',
    );
    expect(line(periodOf('month', d(2026, 12, 1)))).toBe('December 2026 · not started · All');
  });

  it('as Báo cáo and the RM page say it; the Excel file writes the month short, the days in numbers', () => {
    const month = { period: periodOf('month', today), scope: ALL };
    expect(inEnglish(() => viewingLine(viewingText(month, today, PEOPLE, TEAMS, 'wide')))).toBe(
      'November 2026 · 1 – 10 Nov 2026 (MTD) · All',
    );
    expect(inEnglish(() => viewingText(month, today, PEOPLE, TEAMS))).toEqual({
      period: 'Nov 2026',
      mtd: true,
      range: '01/11 – 10/11/2026',
      scope: 'All',
    });
  });

  // G-12: where Vietnamese writes `T11` under a month of a year chart, English its short name (Y13).
  it('names a month of a year chart short', () => {
    expect(monthMark(d(2026, 11, 15))).toBe('T11');
    expect(inEnglish(() => monthMark(d(2026, 11, 15)))).toBe('Nov');
    expect(inEnglish(() => monthMark(d(2027, 1, 1)))).toBe('Jan');
  });
});

describe('viewingLine (the line under the name of the screen)', () => {
  const viewing = { period: 'Tháng 01/2027', mtd: false, range: null, scope: 'Toàn bộ' };

  it('is the period, then the scope', () => {
    expect(viewingLine(viewing)).toBe('Tháng 01/2027 · Toàn bộ');
  });

  it('puts the days counted between them, marked MTD for a month in progress', () => {
    expect(viewingLine({ ...viewing, mtd: true, range: '01/01 – 15/01/2027' })).toBe(
      'Tháng 01/2027 · 01/01 – 15/01/2027 (MTD) · Toàn bộ',
    );
    expect(viewingLine({ ...viewing, period: 'Năm 2027', range: '01/01 – 15/01/2027' })).toBe(
      'Năm 2027 · 01/01 – 15/01/2027 · Toàn bộ',
    );
  });
});

describe('the lead number, Doanh số (mockup tong-quan.html #hero)', () => {
  const lead = (period: Period, today: CalendarDate) =>
    written(kpiTiles(recorded(GOLDEN), period, ALL, today)[0]!);

  it('a period that is over is compared with the whole period before, by its name (C03)', () => {
    const today = d(2027, 3, 15);
    expect(lead(periodOf('month', d(2027, 2, 1)), today).note).toBe('so với cả Tháng 01/2027');
    expect(lead(periodOf('week', d(2027, 3, 1)), today).note).toBe(
      'so với cả Tuần 22/02 – 28/02/2027',
    );
    expect(lead(periodOf('day', d(2027, 3, 9)), today).note).toBe('so với cả Thứ Hai 08/03/2027');
  });

  it('one in progress says what the days before are: as many days, yesterday, the same day a year before', () => {
    const today = d(2027, 3, 15);
    const note = (kind: 'day' | 'week' | 'month' | 'year') =>
      lead(periodOf(kind, today), today).note;

    expect(note('month')).toBe('so với 01/02 – 15/02, cùng số ngày của tháng trước');
    expect(note('week')).toBe('so với 08/03, cùng số ngày của tuần trước');
    expect(note('day')).toBe('so với hôm qua 14/03');
    expect(note('year')).toBe('so với 01/01 – 15/03/2026, cùng ngày tháng của năm trước');
    // The tiles keep the days alone, and a range that is not compared its reason.
    expect(kpiTiles(GOLDEN, periodOf('month', today), ALL, today)[1]!.note).toBe(
      'so với 01/02 – 15/02',
    );
    const range = customPeriod(d(2027, 3, 1), d(2027, 3, 20));
    expect(lead(range, today).note).toBe('Kỳ Tùy chọn không so với kỳ trước');
  });

  it('marks the two amounts of "FYP phát hành − FYP hủy" to be written bold', () => {
    const tile = kpiTiles(GOLDEN, periodOf('month', MTD_VIEWING_DATE), ALL, MTD_VIEWING_DATE)[0]!;

    expect(tile.formula).toBe('FYP phát hành 900 tr − FYP hủy 0 VNĐ');
    expect(strongParts(tile.formula!, tile.strong!)).toEqual([
      { text: 'FYP phát hành ', strong: false },
      { text: '900 tr', strong: true },
      { text: ' − FYP hủy ', strong: false },
      { text: '0 VNĐ', strong: true },
    ]);
    // The same amount twice is found twice; a piece that is not there is passed over.
    expect(strongParts('a 0 − b 0', ['0', '0']).filter((part) => part.strong)).toHaveLength(2);
    expect(strongParts('a 0 − b', ['7', '0'])).toEqual([
      { text: 'a ', strong: false },
      { text: '0', strong: true },
      { text: ' − b', strong: false },
    ]);
  });

  it('before the period starts it is "—", not compared, while its appointments still count', () => {
    const today = d(2026, 12, 1);
    const january = periodOf('month', MTD_VIEWING_DATE);
    expect(lead(january, today)).toMatchObject({
      key: 'revenue',
      value: '—',
      amount: null,
      negative: false,
      formula: null,
      delta: null,
      note: 'kỳ chưa bắt đầu',
    });
    expect(appointmentCounts(APPOINTMENTS, january, ALL, PEOPLE, today).total).toBeGreaterThan(0);
  });

  it('says where the period stands: MTD, today, to today, over, not started', () => {
    const today = d(2026, 11, 10);
    expect(periodFlag(periodOf('month', today), today)).toBe('MTD');
    expect(periodFlag(periodOf('day', today), today)).toBe('hôm nay');
    expect(periodFlag(periodOf('week', today), today)).toBe('tới hôm nay');
    expect(periodFlag(periodOf('year', today), today)).toBe('tới hôm nay');
    expect(periodFlag(periodOf('month', d(2026, 10, 1)), today)).toBe('kỳ đã qua');
    expect(periodFlag(periodOf('month', d(2026, 12, 1)), today)).toBe('chưa bắt đầu');
    // The last day of a period is still in it.
    expect(periodFlag(periodOf('month', d(2026, 11, 30)), d(2026, 11, 30))).toBe('MTD');
  });
});

describe('dayText', () => {
  it('names a day by its weekday, then its date as dd/mm or as written', () => {
    expect(dayText(d(2026, 11, 10))).toBe('Thứ Ba 10/11');
    expect(dayText(d(2026, 11, 15), '15/11/2026')).toBe('Chủ Nhật 15/11/2026');
  });

  it('gives its two parts, for a weekday set apart: the words with {weekday} left in, the weekday', () => {
    expect(dayParts(d(2026, 11, 15))).toEqual({ words: '{weekday} 15/11', weekday: 'Chủ Nhật' });
  });

  it('is the day of the line "Hôm nay" of Forecast and of its Excel file', () => {
    expect(forecastToday(d(2029, 3, 13))).toBe('Hôm nay Thứ Ba 13/03/2029');
  });
});

describe('periodLongName, comparedText', () => {
  it('names a week and a day by what they are, a month and a year as the picker does', () => {
    expect(periodLongName(periodOf('day', d(2026, 11, 9)))).toBe('Thứ Hai 09/11/2026');
    expect(periodLongName(periodOf('week', d(2026, 11, 9)))).toBe('Tuần 09/11 – 15/11/2026');
    expect(periodLongName(periodOf('month', d(2026, 11, 9)))).toBe('Tháng 11/2026');
    expect(periodLongName(periodOf('year', d(2026, 11, 9)))).toBe('Năm 2026');
    expect(periodLongName(customPeriod(d(2026, 11, 1), d(2026, 11, 9)))).toBe('01/11 – 09/11/2026');
  });

  it('the days compared with: a whole period by name, else the days, their year when another', () => {
    const november = periodOf('month', d(2026, 11, 1));
    const days = (from: CalendarDate, to: CalendarDate) => customPeriod(from, to);
    expect(comparedText(periodOf('month', d(2026, 10, 1)), november, true)).toBe(
      'cả Tháng 10/2026',
    );
    expect(comparedText(days(d(2026, 10, 1), d(2026, 10, 10)), november, false)).toBe(
      '01/10 – 10/10',
    );
    expect(comparedText(periodOf('day', d(2026, 10, 1)), november, false)).toBe('01/10');
    expect(
      comparedText(days(d(2025, 12, 1), d(2025, 12, 10)), periodOf('month', d(2026, 1, 1)), false),
    ).toBe('01/12 – 10/12/2025');
  });

  // Review notes, T-620: the days of one year are written as every range of days with no year.
  it('writes the days of the year viewed as `dayRange` does; days of another year keep it', () => {
    const january = periodOf('month', d(2026, 1, 1));
    const window = customPeriod(d(2026, 1, 1), d(2026, 1, 10));
    expect(comparedText(window, january, false)).toBe(dayRange(window));
    expect(comparedText(customPeriod(d(2025, 12, 28), d(2026, 1, 3)), january, false)).toBe(
      '28/12/2025 – 03/01/2026',
    );
  });
});

describe('a tile opens Báo cáo at the period and scope viewed', () => {
  const report = { ...GOLDEN, customers: [], teams: TEAMS };
  const period = periodOf('month', MTD_VIEWING_DATE);

  it.each<Scope>([ALL, { kind: 'team', teamId: TEAMS[0]!.id }, { kind: 'rm', rmId: 're-an' }])(
    'the tiles count what Tổng hợp of Báo cáo counts for the same scope: %o',
    (scope) => {
      const tiles = byKey(kpiTiles(GOLDEN, period, scope, MTD_VIEWING_DATE));
      const { metrics } = reportRows(report, period, scope, MTD_VIEWING_DATE).summary;
      expect(tiles.net!.amount).toBe(metrics!.netCount);
      expect(tiles.revenue!.amount).toBe(metrics!.revenue);
      expect(tiles.rf!.amount).toBe(metrics!.rfCount);
    },
  );

  it('the team picked is counted alone, no longer every team together', () => {
    const of = (scope: Scope) => kpiTiles(GOLDEN, period, scope, MTD_VIEWING_DATE)[0]!.amount;
    const teams = TEAMS.map((team) => of({ kind: 'team', teamId: team.id }) ?? 0);
    expect(teams.reduce((sum, amount) => sum + amount, 0)).toBe(of(ALL));
    expect(teams).not.toContain(of(ALL));
  });

  it('Báo cáo opens on the period asked for, then on the month of today again', () => {
    const august = periodOf('month', d(2026, 8, 1));
    openReportAt(august);
    expect(reportPeriod(MTD_VIEWING_DATE)).toBe(august);
    reportOpened();
    expect(reportPeriod(MTD_VIEWING_DATE)).toEqual(period);
  });
});

describe('isBlankData', () => {
  const none = { teams: [], people: [], customers: [], appointments: [], policies: [] };
  const support = PEOPLE.find((person) => person.teamId === null);

  it('is blank with no record, live or in the trash', () => {
    expect(isBlankData(none, () => 0)).toBe(true);
  });

  it('is not blank once a support person (IS / BD / BDM, in no team) is there', () => {
    expect(support).toBeDefined();
    expect(isBlankData({ ...none, people: [support!] }, () => 0)).toBe(false);
  });

  it('is not blank while the trash holds a record, a team just deleted say', () => {
    expect(isBlankData(none, () => 1)).toBe(false);
  });

  it('reads the trash only when nothing is live', () => {
    const trashed = () => {
      throw new Error('the trash is read');
    };
    expect(isBlankData({ ...none, teams: TEAMS }, trashed)).toBe(false);
  });
});
