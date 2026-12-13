import type { Person, Team } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  narrowScope,
  pinChoice,
  rmOptions,
  resolveScope,
  scopeName,
  teamLeads,
  teamRms,
  type ScopeChoice,
} from './scope';

const teams: Team[] = [
  { id: 't1', name: 'Bình Minh' },
  { id: 't2', name: 'Sao Mai' },
];
const people: Person[] = [
  { id: 'tl1', name: 'An', role: 'TL', teamId: 't1' },
  { id: 're1', name: 'Bình', role: 'RM', teamId: 't1' },
  { id: 're2', name: 'Chi', role: 'RM', teamId: 't2' },
];

describe('resolveScope', () => {
  it('keeps everyone', () => {
    expect(resolveScope({ kind: 'all' }, teams, people)).toEqual({ kind: 'all' });
  });

  it('keeps the chosen team or RM while it still exists', () => {
    expect(resolveScope({ kind: 'team', id: 't2' }, teams, people)).toEqual({
      kind: 'team',
      teamId: 't2',
    });
    expect(resolveScope({ kind: 'rm', id: 're2' }, teams, people)).toEqual({
      kind: 'rm',
      rmId: 're2',
    });
  });

  it('falls back to the first team or RM when the one chosen is gone', () => {
    expect(resolveScope({ kind: 'team', id: 'gone' }, teams, people)).toEqual({
      kind: 'team',
      teamId: 't1',
    });
    // A TL has no metrics, so only an RM can be the scope.
    expect(resolveScope({ kind: 'rm', id: 'tl1' }, teams, people)).toEqual({
      kind: 'rm',
      rmId: 're1',
    });
  });

  it('shows everyone when there is no team or RM to pick', () => {
    expect(resolveScope({ kind: 'team', id: 't1' }, [], people)).toEqual({ kind: 'all' });
    expect(resolveScope({ kind: 'rm', id: 're1' }, teams, [])).toEqual({ kind: 'all' });
  });
});

describe('pinChoice', () => {
  it('pins the team shown in place of one gone, so a name changed or added never moves it', () => {
    const choice: ScopeChoice = { kind: 'team', id: 'gone' };
    const pinned = pinChoice(choice, resolveScope(choice, teams, people));
    expect(pinned).toEqual({ kind: 'team', id: 't1' });
    // Bình Minh renamed Xuân Thu, then An Phú created: both now sort before it.
    const later: Team[] = [{ id: 't0', name: 'An Phú' }, teams[1]!, { id: 't1', name: 'Xuân Thu' }];
    expect(resolveScope(pinned, later, people)).toEqual({ kind: 'team', teamId: 't1' });
  });

  it('pins the RM shown in place of one gone', () => {
    const choice: ScopeChoice = { kind: 'rm', id: 'gone' };
    expect(pinChoice(choice, resolveScope(choice, teams, people))).toEqual({
      kind: 'rm',
      id: 're1',
    });
  });

  it('leaves a choice that names what is shown, or shows everyone, as it is', () => {
    const team: ScopeChoice = { kind: 'team', id: 't2' };
    expect(pinChoice(team, resolveScope(team, teams, people))).toBe(team);
    const all: ScopeChoice = { kind: 'all' };
    expect(pinChoice(all, { kind: 'all' })).toBe(all);
    // No team left to pick: everyone is shown, and the first team created is the one shown.
    const none: ScopeChoice = { kind: 'team', id: 't1' };
    expect(pinChoice(none, resolveScope(none, [], people))).toBe(none);
  });

  it('moves a team gone to the first one, without the RM picked in the team gone', () => {
    const choice: ScopeChoice = { kind: 'team', id: 'gone', rmInTeam: 're9' };
    expect(pinChoice(choice, resolveScope(choice, teams, people))).toEqual({
      kind: 'team',
      id: 't1',
    });
  });
});

describe('teamLeads', () => {
  const staff: Person[] = [
    { id: 'tl2', name: 'Yến', role: 'TL', teamId: 't1' },
    { id: 'rm1', name: 'Bình', role: 'RM', teamId: 't1' },
    { id: 'tl3', name: 'Chi', role: 'TL', teamId: 't2' },
    { id: 'tl1', name: 'Ánh', role: 'TL', teamId: 't1' },
    { id: 'is', name: 'Đạt', role: 'IS', teamId: null },
  ];

  it('gives the TL of one team, by name, as the RM of a team are', () => {
    expect(teamLeads(staff, 't1').map((lead) => lead.id)).toEqual(['tl1', 'tl2']);
    expect(teamLeads(staff, 't2').map((lead) => lead.id)).toEqual(['tl3']);
  });

  it('gives none for a team without a TL', () => {
    expect(teamLeads(staff, 't9')).toEqual([]);
  });
});

describe('rmOptions', () => {
  const threeTeams: Team[] = [
    { id: 'sm', name: 'Sao Mai' },
    { id: 'bm', name: 'Bình Minh' },
    { id: 'hd', name: 'Hừng Đông' },
  ];
  const staff: Person[] = [
    { id: 'r1', name: 'Yến', role: 'RM', teamId: 'sm' },
    { id: 'r2', name: 'Đạt', role: 'RM', teamId: 'bm' },
    { id: 'tl', name: 'Ánh', role: 'TL', teamId: 'bm' },
    { id: 'r3', name: 'Dung', role: 'RM', teamId: 'bm' },
    { id: 'is', name: 'Bảo', role: 'IS', teamId: 'hd' },
    { id: 'r4', name: 'Hà', role: 'RM', teamId: 'hd' },
    { id: 'bd', name: 'Cường', role: 'BD', teamId: 'sm' },
    { id: 'r5', name: 'An', role: 'RM', teamId: 'sm' },
    { id: 'bdm', name: 'Duy', role: 'BDM', teamId: 'hd' },
    { id: 'r6', name: 'Em', role: 'RM', teamId: 'bm' },
  ];

  it('orders the RM by team, then by name, with Vietnamese letters in place', () => {
    expect(rmOptions(staff, threeTeams).map((option) => option.label)).toEqual([
      'Dung · Bình Minh',
      'Đạt · Bình Minh',
      'Em · Bình Minh',
      'Hà · Hừng Đông',
      'An · Sao Mai',
      'Yến · Sao Mai',
    ]);
  });

  it('is where the RM scope falls back to its first RM', () => {
    expect(resolveScope({ kind: 'rm', id: 'gone' }, threeTeams, staff)).toEqual({
      kind: 'rm',
      rmId: 'r3',
    });
  });

  it('leaves out TL, IS, BD and BDM', () => {
    const values = rmOptions(staff, threeTeams).map((option) => option.value);
    for (const id of ['tl', 'is', 'bd', 'bdm']) expect(values).not.toContain(id);
  });
});

describe('narrowScope', () => {
  const team = { kind: 'team', teamId: 't1' } as const;

  it('narrows a team to the RM picked within it', () => {
    expect(narrowScope(team, 're1', people)).toEqual({ kind: 'rm', rmId: 're1' });
  });

  it('keeps the team when the RM picked is not one of its RM', () => {
    expect(narrowScope(team, undefined, people)).toBe(team);
    // Of another team, moved away, or deleted (not listed any more).
    expect(narrowScope(team, 're2', people)).toBe(team);
    expect(narrowScope(team, 'gone', people)).toBe(team);
    // A TL is not an RM.
    expect(narrowScope(team, 'tl1', people)).toBe(team);
  });

  it('leaves the Everyone and RM scopes as they are', () => {
    expect(narrowScope({ kind: 'all' }, 're1', people)).toEqual({ kind: 'all' });
    expect(narrowScope({ kind: 'rm', rmId: 're2' }, 're1', people)).toEqual({
      kind: 'rm',
      rmId: 're2',
    });
  });
});

describe('teamRms', () => {
  it('lists the RM of one team by name, with Vietnamese letters in place', () => {
    const staff: Person[] = [
      { id: 'r1', name: 'Em', role: 'RM', teamId: 'bm' },
      { id: 'tl', name: 'Ánh', role: 'TL', teamId: 'bm' },
      { id: 'r2', name: 'Đạt', role: 'RM', teamId: 'bm' },
      { id: 'r3', name: 'An', role: 'RM', teamId: 'sm' },
      { id: 'r4', name: 'Dung', role: 'RM', teamId: 'bm' },
    ];
    expect(teamRms(staff, 'bm').map((rm) => rm.name)).toEqual(['Dung', 'Đạt', 'Em']);
  });
});

describe('scopeName', () => {
  it('names everyone, a team and an RM', () => {
    expect(scopeName({ kind: 'all' }, teams, people)).toBe('Toàn bộ');
    expect(scopeName({ kind: 'team', teamId: 't2' }, teams, people)).toBe('Team Sao Mai');
    expect(scopeName({ kind: 'rm', rmId: 're1' }, teams, people)).toBe('RM Bình');
  });

  it('leaves the name of a team or RM that is gone empty', () => {
    expect(scopeName({ kind: 'team', teamId: 'gone' }, teams, people)).toBe('Team ');
    expect(scopeName({ kind: 'rm', rmId: 'gone' }, teams, people)).toBe('RM ');
  });
});
