import { useState } from 'react';
import type { TrashRow } from '@p2c/db';
import { Button, Dialog } from '@p2c/ui';
import { useAppData, useToday } from '../data/AppDataContext';
import { t } from '../i18n';
import { useNameMask } from '../shell/NameMask';
import { ALERT } from './classes';
import { FailureAlert } from './customers/CustomerDialogs';
import { stageBadge } from './stage-badge';
import { restoreRow, restoreView, shownRow, type TrashNames } from './trash-view';

/**
 * Mockup 11b, 11c: restoring always asks first and says what it does (TR-8). The command checks
 * again; a refusal (the data changed, or is being replaced: E17) shows here and the dialog stays.
 * `names` are the trash's as shown, so the dialog says what the button that opened it says, and a
 * refusal what the line of the row says (DR6-184).
 */
export function RestoreDialog({
  row,
  names,
  onClose,
  onRestored,
}: {
  row: TrashRow;
  names: TrashNames;
  onClose: () => void;
  onRestored: () => void;
}) {
  const app = useAppData();
  const [failure, setFailure] = useState<string>();
  // An appointment's status as "Bản ghi" writes it, by the same day (NT-TR-07).
  const today = useToday();
  const { masked } = useNameMask();
  const view = restoreView(shownRow(row, masked), today, names);
  const restore = () => {
    const refused = restoreRow(app, row, masked, names);
    if (refused === null) onRestored();
    else setFailure(refused);
  };
  return (
    <Dialog
      closeLabel={t('dialog.close')}
      size="confirm"
      title={view.title}
      subtitle={view.subtitle}
      onClose={onClose}
      onSubmit={restore}
      actions={
        <>
          <Button onClick={onClose}>{t('customerForm.cancel')}</Button>
          <Button type="submit" variant="primary">
            {t('trash.restore.confirm')}
          </Button>
        </>
      }
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      {view.facts.length > 0 && (
        <dl className="m-0 flex flex-col gap-1.5 tabular-nums">
          {view.facts.map((fact) => (
            <div key={fact.term} className="flex gap-3">
              <dt className="w-32 shrink-0 text-fg-3">{fact.term}</dt>
              <dd className="m-0 flex flex-wrap items-center gap-1">
                {fact.text}
                {fact.stage && stageBadge(fact.stage)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className={`${ALERT} border-info`}>
        {view.effect.title && <b className="block">{view.effect.title}</b>}
        {view.effect.body}
      </p>
    </Dialog>
  );
}
