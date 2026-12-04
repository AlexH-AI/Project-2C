import type { Person, Scope, Team } from '@p2c/domain';
import { MenuButton } from '@p2c/ui';
import { useState } from 'react';
import { t } from '../i18n';
import type { ScopeChoice } from './scope';
import { openTeamOf, pickScope, scopeLabel, scopeMenu, teamOfRow } from './scope-menu';

/**
 * "Góc nhìn" on the toolbar (mockup app-shell.html `#toolbar`): one pill naming the scope shown,
 * which opens a menu: everyone, a whole team or one RM. A choice applies at once.
 */
export function ScopePicker({
  scope,
  teams,
  people,
  onChange,
}: {
  /** The resolved scope, so the pill names the team or RM actually used. */
  scope: Scope;
  teams: readonly Team[];
  people: readonly Person[];
  onChange: (choice: ScopeChoice) => void;
}) {
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  const name = scopeLabel(scope, teams, people);
  return (
    <MenuButton
      label={t('scope.pill', { name })}
      text={name}
      title={t('scope.label')}
      rows={scopeMenu(scope, teams, people, openTeam)}
      onOpen={() => setOpenTeam(openTeamOf(scope, people))}
      onPick={(key) => {
        const team = teamOfRow(key);
        const choice = pickScope(key);
        if (team) setOpenTeam((open) => (open === team ? null : team));
        else if (choice) onChange(choice);
      }}
    />
  );
}
