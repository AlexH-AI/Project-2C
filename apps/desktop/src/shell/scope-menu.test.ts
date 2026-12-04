import type { Person, Team } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import { SECTIONS, usesScope } from './routes';
import { openTeamOf, pickScope, scopeLabel, scopeMenu, teamOfRow } from './scope-menu';

const teams: Team[] = [
  { id: 't2', name: 'Sao Mai' },
  { id: 't1', name: 'Bình Minh' },
];
const people: Person[] = [
  { id: 'tl1', name: 'An', role: 'TL', teamId: 't1' },
  { id: 'rm2', name: 'Chi', role: 'RM', teamId: 't1' },
  { id: 'rm1', name: 'Bình', role: 'RM', teamId: 't1' },
  { id: 'rm3', name: 'Dung', role: 'RM', teamId: 't2' },
];
const keys = (rows: readonly { key: string }[]) => rows.map((row) => row.key);

describe('scopeMenu (mockup app-shell.html #toolbar)', () => {
  it('lists everyone, then each team by name with its number of RM', () => {
    const rows = scopeMenu({ kind: 'all' }, teams, people, null);

    expect(rows).toEqual([
      { key: 'all', label: 'Toàn bộ', checked: true },
      { key: 'team:t1', label: 'Team Bình Minh', note: '2 RM', expanded: false, divided: true },
      { key: 'team:t2', label: 'Team Sao Mai', note: '1 RM', expanded: false, divided: false },
    ]);
  });

  it('opens a team into "Cả team" and its RM by name; the TL is no row', () => {
    const rows = scopeMenu({ kind: 'all' }, teams, people, 't1');

    expect(rows.slice(1, 5)).toEqual([
      { key: 'team:t1', label: 'Team Bình Minh', note: '2 RM', expanded: true, divided: true },
      { key: 'whole:t1', label: 'Cả team', sub: true, checked: false },
      { key: 'rm:rm1', label: 'Bình', sub: true, checked: false },
      { key: 'rm:rm2', label: 'Chi', sub: true, checked: false },
    ]);
  });

  it('checks the one row of the scope shown: the whole team, or the RM', () => {
    const open = 't1';
    const checked = (rows: readonly { key: string; checked?: boolean }[]) =>
      keys(rows.filter((row) => row.checked));

    expect(checked(scopeMenu({ kind: 'team', teamId: 't1' }, teams, people, open))).toEqual([
      'whole:t1',
    ]);
    expect(checked(scopeMenu({ kind: 'rm', rmId: 'rm2' }, teams, people, open))).toEqual([
      'rm:rm2',
    ]);
    // The row of the scope is under a closed team: none is checked until it opens.
    expect(checked(scopeMenu({ kind: 'rm', rmId: 'rm3' }, teams, people, open))).toEqual([]);
  });

  it('is one menu for every screen with a scope, Tổng quan too: no "Mọi team" (G3 đợt c, điểm 6)', () => {
    const rows = scopeMenu({ kind: 'team', teamId: 't2' }, teams, people, 't2');

    expect(SECTIONS.filter((screen) => usesScope(screen))).toEqual([
      'overview',
      'appointments',
      'customers',
      'forecast',
      'reports',
    ]);
    expect(rows).toEqual([
      { key: 'all', label: 'Toàn bộ', checked: false },
      { key: 'team:t1', label: 'Team Bình Minh', note: '2 RM', expanded: false, divided: true },
      { key: 'team:t2', label: 'Team Sao Mai', note: '1 RM', expanded: true, divided: false },
      { key: 'whole:t2', label: 'Cả team', sub: true, checked: true },
      { key: 'rm:rm3', label: 'Dung', sub: true, checked: false },
    ]);
  });
});

describe('pickScope', () => {
  it('picks everyone, a whole team or an RM', () => {
    expect(pickScope('all')).toEqual({ kind: 'all' });
    // A new choice: the RM picked within the team before is not carried along.
    expect(pickScope('whole:t2')).toEqual({ kind: 'team', id: 't2' });
    expect(pickScope('rm:rm3')).toEqual({ kind: 'rm', id: 'rm3' });
    expect(pickScope('teams')).toBeNull();
  });

  it('a team row picks nothing: it only opens its team', () => {
    expect(pickScope('team:t1')).toBeNull();
    expect(teamOfRow('team:t1')).toBe('t1');
    expect(teamOfRow('whole:t1')).toBeNull();
    expect(teamOfRow('all')).toBeNull();
  });
});

describe('scopeLabel (the words on the pill)', () => {
  it('names everyone, the team, or the RM alone', () => {
    expect(scopeLabel({ kind: 'all' }, teams, people)).toBe('Toàn bộ');
    expect(scopeLabel({ kind: 'team', teamId: 't2' }, teams, people)).toBe('Team Sao Mai');
    expect(scopeLabel({ kind: 'rm', rmId: 'rm1' }, teams, people)).toBe('Bình');
  });

  it('leaves the name of an RM that is gone empty', () => {
    expect(scopeLabel({ kind: 'rm', rmId: 'gone' }, teams, people)).toBe('');
  });
});

describe('openTeamOf (the team open when the menu opens)', () => {
  it('is the team of the scope, or of its RM', () => {
    expect(openTeamOf({ kind: 'team', teamId: 't2' }, people)).toBe('t2');
    expect(openTeamOf({ kind: 'rm', rmId: 'rm1' }, people)).toBe('t1');
  });

  it('is none for everyone and for an RM that is gone', () => {
    expect(openTeamOf({ kind: 'all' }, people)).toBeNull();
    expect(openTeamOf({ kind: 'rm', rmId: 'gone' }, people)).toBeNull();
  });
});
