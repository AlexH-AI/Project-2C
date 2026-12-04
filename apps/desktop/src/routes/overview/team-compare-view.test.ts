import { calendarDate, periodOf, type Period, type Scope } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  APPOINTMENTS,
  APPOINTMENTS_B,
  PEOPLE,
  POLICIES,
  POLICY_ROWS_B,
  STAGE_TRANSITIONS,
  STAGE_TRANSITIONS_B,
  TEAMS,
} from '../../../../../packages/domain/src/golden/metrics.fixture';
import { teamCompare as compare, type CompareRow, type TeamCompareData } from './team-compare-view';

const GOLDEN = {
  people: PEOPLE,
  teams: TEAMS,
  policies: POLICIES,
  appointments: APPOINTMENTS,
  transitions: STAGE_TRANSITIONS,
};
// Scenario B (golden B): policies cancelled, as the app reads them.
const GOLDEN_B: TeamCompareData = {
  people: PEOPLE,
  teams: TEAMS,
  policies: POLICY_ROWS_B.filter((row) => !row.deleted).map((row) => row.policy),
  appointments: APPOINTMENTS_B,
  transitions: STAGE_TRANSITIONS_B,
};
const ALL: Scope = { kind: 'all' };
// The table of everyone or of a team; an RM has none (the last case).
const teamCompare = (
  data: TeamCompareData,
  period: Period,
  today: typeof AFTER_B,
  scope: Scope = ALL,
) => compare(data, period, today, scope)!;
const d = calendarDate;
const AFTER_B = d(2028, 3, 15);
const JAN_2027 = periodOf('month', d(2027, 1, 1));
const MILLION = 1_000_000;

const FIGURES = ['met', 'rfCount', 'submittedCount', 'caseSize', 'issuedCount', 'revenue'] as const;

const texts = (row: CompareRow | undefined) => row?.cells.map((cell) => cell.text);

const figures = (row: CompareRow) => ({
  met: row.met,
  rfCount: row.metrics?.rfCount,
  submittedCount: row.metrics?.submittedCount,
  caseSize: row.metrics?.caseSize,
  issuedCount: row.metrics?.issuedCount,
  revenue: row.metrics?.revenue,
});

describe('teamCompare', () => {
  it('adds the teams up in Tổng: Team A 2/3 + Team B 3/2 → 5/5 = 100% (G09–G11)', () => {
    const view = teamCompare(GOLDEN, JAN_2027, d(2027, 3, 15));
    const [a, b] = view.teams;

    expect(view.teams.map((team) => team.name)).toEqual(['Team A', 'Team B']);
    expect(texts(a)).toEqual(['5', '3', '3', '1.5 tỷ', '2', '0', '1.5 tỷ', '66.7%', '0%']);
    expect(texts(b)).toEqual(['4', '2', '2', '400 tr', '3', '0', '800 tr', '150%', '0%']);
    expect(view.total.name).toBe('Tổng');
    expect(figures(view.total)).toEqual({
      met: 9,
      rfCount: 5,
      submittedCount: 5,
      caseSize: 1_900 * MILLION,
      issuedCount: 5,
      revenue: 2_300 * MILLION,
    });
    expect(view.total.metrics?.closeRate).toEqual({ numerator: 5, denominator: 5 });
    expect(texts(view.total)).toEqual(['9', '5', '5', '1.9 tỷ', '5', '0', '2.3 tỷ', '100%', '0%']);
  });

  it('lists the teams by Vietnamese name: D before Đ, whatever order they were made in', () => {
    const [a, b] = TEAMS as [(typeof TEAMS)[number], (typeof TEAMS)[number]];
    const teams = [
      { ...b, name: 'Đông Hải' },
      { ...a, name: 'Dương Quang' },
    ];
    const view = teamCompare({ ...GOLDEN, teams }, JAN_2027, d(2027, 3, 15));

    expect(view.teams.map((team) => team.name)).toEqual(['Dương Quang', 'Đông Hải']);
  });

  it('lists the RM of each team by name, and they add up to the team row', () => {
    const view = teamCompare(GOLDEN, JAN_2027, d(2027, 3, 15));
    const [a] = view.teams;

    expect(a?.rms.map((rm) => rm.name)).toEqual(['An', 'Bình']);
    expect(a?.rms.map(texts)).toEqual([
      ['1', '1', '2', '500 tr', '1', '0', '500 tr', '100%', '0%'],
      ['4', '2', '1', '1 tỷ', '1', '0', '1 tỷ', '50%', '0%'],
    ]);
    for (const team of view.teams) {
      for (const key of FIGURES) {
        const sum = team.rms.reduce((total, rm) => total + (figures(rm)[key] ?? 0), 0);
        expect(sum, `${team.name} ${key}`).toBe(figures(team)[key]);
      }
    }
  });

  it('counts results up to today (G18), "—" for 0 RF and "0 VNĐ" for no money', () => {
    // 01/01 – 15/01: RF ap-03, ap-04, ap-09; submitted hd-05, hd-06; issued hd-01, hd-07.
    const view = teamCompare(GOLDEN, JAN_2027, d(2027, 1, 15));
    const [a, b] = view.teams;

    expect(view.range).toBe('01/01 – 15/01/2027');
    expect(texts(a)).toEqual(['5', '2', '0', '0 VNĐ', '1', '0', '500 tr', '50%', '0%']);
    expect(texts(b)).toEqual(['4', '1', '2', '400 tr', '1', '0', '400 tr', '100%', '0%']);
    expect(b?.rms.map((rm) => rm.name)).toEqual(['Chi', 'Dũng']);
    expect(texts(b?.rms[1])).toEqual(['1', '0', '0', '0 VNĐ', '1', '0', '400 tr', '—', '0%']);
    expect(texts(view.total)).toEqual(['9', '3', '2', '400 tr', '2', '0', '900 tr', '66.7%', '0%']);
  });

  it('a period not started yet has "—" for every result', () => {
    const view = teamCompare(GOLDEN, periodOf('month', d(2027, 2, 1)), d(2027, 1, 15));

    expect(view.range).toBeNull();
    expect(texts(view.total)).toEqual(['0', '—', '—', '—', '—', '—', '—', '—', '—']);
  });

  it('without teams, Tổng is "—" before the period starts and 0 once it has', () => {
    const noTeams = { ...GOLDEN, teams: [] };
    const today = d(2027, 1, 15);
    const total = (period: Period) => teamCompare(noTeams, period, today).total;

    expect(total(periodOf('month', d(2027, 2, 1))).metrics).toBeNull();
    expect(texts(total(periodOf('month', d(2027, 2, 1))))).toEqual([
      '0',
      '—',
      '—',
      '—',
      '—',
      '—',
      '—',
      '—',
      '—',
    ]);
    for (const period of [periodOf('month', today), periodOf('month', d(2026, 12, 1))]) {
      expect(texts(total(period))).toEqual(['0', '0', '0', '0 VNĐ', '0', '0', '0 VNĐ', '—', '—']);
    }
  });

  it('counts the first day of the month as that one day', () => {
    const today = d(2027, 4, 1);

    expect(teamCompare(GOLDEN, periodOf('month', today), today).range).toBe('01/04/2027');
  });

  // Columns: Đã gặp, Chuyển RF, HĐ nộp, Case size, HĐ phát hành, HĐ hủy, Doanh số, Tỷ lệ chốt, Tỷ lệ hủy.
  it('has HĐ hủy and Tỷ lệ hủy, nine columns of numbers (golden B G29 – G31)', () => {
    const view = teamCompare(GOLDEN_B, periodOf('month', d(2028, 1, 1)), AFTER_B);
    const [a, b] = view.teams;

    expect(view).toMatchObject({ title: 'So sánh team', head: 'Team', rms: [] });
    expect(view.hint).toBe('bấm một team để xem RM');
    expect(texts(a)?.slice(1)).toEqual(['3', '3', '900 tr', '3', '2', '300 tr', '100%', '66.7%']);
    expect(texts(b)?.slice(1)).toEqual(['2', '4', '1.15 tỷ', '4', '2', '650 tr', '200%', '50%']);
    expect(texts(view.total)?.slice(1)).toEqual([
      '5',
      '7',
      '2.05 tỷ',
      '7',
      '4',
      '950 tr',
      '140%',
      '57.1%',
    ]);
    // Dũng (G25): issued 1, cancelled 1, no RF.
    expect(texts(b?.rms[1])?.slice(4)).toEqual(['1', '1', '0 VNĐ', '—', '100%']);
  });

  it('writes Tỷ lệ hủy "—" with nothing issued, and Doanh số below 0 in red (G24, G28)', () => {
    const view = teamCompare(GOLDEN_B, periodOf('week', d(2028, 1, 10)), AFTER_B);
    const dung = view.teams[1]?.rms[1];

    expect(texts(dung)?.slice(4)).toEqual(['0', '1', '-200 tr', '—', '—']);
    expect(dung?.cells[6]).toEqual({ text: '-200 tr', look: 'negative' });
    const week3 = teamCompare(GOLDEN_B, periodOf('week', d(2028, 1, 17)), AFTER_B);
    expect(week3.total.cells[6]).toEqual({ text: '-530 tr', look: 'negative' });
  });

  it('writes a 0 fainter, a rate never, and draws a bar in Doanh số of a team, the best one full', () => {
    const view = teamCompare(GOLDEN_B, periodOf('month', d(2028, 1, 1)), AFTER_B);
    const [a, b] = view.teams;
    const dung = b?.rms[1];

    expect(b?.cells[6]).toEqual({ text: '650 tr', bar: 1 });
    expect(a?.cells[6]?.bar).toBeCloseTo(300 / 650);
    // An RM and Tổng have no bar; a 0 is faint, also "0 VNĐ".
    expect(dung?.cells[6]).toEqual({ text: '0 VNĐ', look: 'zero' });
    expect(dung?.cells[1]).toEqual({ text: '0', look: 'zero' });
    expect(dung?.cells[7]).toEqual({ text: '—' });
    expect(view.total.cells[6]).toEqual({ text: '950 tr' });
    // Before the period starts every result is a faint "—"; no team has a bar when none sold.
    const later = teamCompare(GOLDEN_B, periodOf('month', d(2028, 4, 1)), AFTER_B);
    expect(later.teams[0]?.cells[6]).toEqual({ text: '—', look: 'zero' });
    const none = teamCompare(GOLDEN_B, periodOf('month', d(2027, 6, 1)), AFTER_B);
    expect(none.teams[0]?.cells[6]).toEqual({ text: '0 VNĐ', look: 'zero' });
  });

  it('lists the RM of the team picked, by name, under "RM của team …", Tổng being the team (G30)', () => {
    const scope: Scope = { kind: 'team', teamId: 'team-a' };
    const view = teamCompare(GOLDEN_B, periodOf('month', d(2028, 1, 1)), AFTER_B, scope);

    expect(view).toMatchObject({ title: 'RM của team Team A', head: 'RM', teams: [] });
    expect(view.hint).toBe('2 RM · TL Hà');
    expect(view.rms.map((rm) => rm.name)).toEqual(['An', 'Bình']);
    // An (G32), Bình (G33); no bar on an RM.
    expect(texts(view.rms[0])?.slice(4)).toEqual(['2', '1', '300 tr', '100%', '50%']);
    expect(view.rms[0]?.cells[6]).toEqual({ text: '300 tr' });
    expect(texts(view.total)?.slice(1)).toEqual([
      '3',
      '3',
      '900 tr',
      '3',
      '2',
      '300 tr',
      '100%',
      '66.7%',
    ]);
    // A team with no TL says its RM only.
    const b = teamCompare(GOLDEN_B, periodOf('month', d(2028, 1, 1)), AFTER_B, {
      kind: 'team',
      teamId: 'team-b',
    });
    expect(b.hint).toBe('2 RM');
  });

  it('has no table for an RM', () => {
    const scope: Scope = { kind: 'rm', rmId: 're-an' };

    expect(compare(GOLDEN_B, periodOf('month', d(2028, 1, 1)), AFTER_B, scope)).toBeNull();
  });
});
