import { useState } from 'react';
import {
  cancelPolicy,
  issuePolicy,
  softDeletePolicy,
  submitPolicy,
  updatePolicy,
  type CustomerRecord,
} from '@p2c/db';
import {
  formatDate,
  normalizeText,
  type CalendarDate,
  type Money,
  type Person,
  type Policy,
  type Team,
} from '@p2c/domain';
import { Button, Dialog, SelectField, TextField } from '@p2c/ui';
import { useAppData } from '../../data/AppDataContext';
import { errorMessage, joinParts, t } from '../../i18n';
import { useMasked } from '../../shell/NameMask';
import { rmOptions } from '../../shell/scope';
import { useToast, useTrashUndo } from '../../shell/Toasts';
import { dayText } from '../appointments/appointment-form';
import { ALERT } from '../classes';
import { dateRead } from '../date-text';
import { MoneyField } from '../MoneyField';
import {
  amountRead,
  formatAmount,
  formatAmountCompact,
  formatAmountDelta,
  formRefusal,
} from '../money-view';
import { Actions, FailureAlert, InvalidAlert, useSaveFailure } from './CustomerDialogs';
import {
  cancelChange,
  effectText,
  monthOf,
  openDraft,
  policyChange,
  policyStatusText,
  readCancelledDate,
  readPolicy,
  type CancelledDateResult,
  type FypResult,
  type IssuedDateResult,
  type PolicyDraft,
  type PolicyMode,
} from './policy-form';

export type { PolicyMode } from './policy-form';

/** What stands under an FYP field the form refuses: an FYP of 0, or what the money field refuses. */
const fypRefusal = (read: FypResult, text: string) =>
  read.ok ? undefined : formRefusal(read, text, { code: 'zero', message: t('policyForm.zero') });

/** Mockups 8a–8d: the policy block of the customer profile opens this. */
export function PolicyDialog({
  customer,
  mode,
  people,
  teams,
  caseSize,
  onClose,
}: {
  customer: CustomerRecord;
  mode: PolicyMode;
  people: readonly Person[];
  teams: readonly Team[];
  /** The expected case size of the latest met meeting, shown for reference on a new policy. */
  caseSize: Money | null;
  onClose: () => void;
}) {
  const app = useAppData();
  const masked = useMasked();
  const today = app.today();
  const saved = mode.kind === 'new' ? null : mode.policy;
  const [opened] = useState(() => openDraft(mode, today));
  const [draft, setDraft] = useState(opened.draft);
  const [rmId, setRmId] = useState(customer.rmId);
  const [attempted, setAttempted] = useState(false);
  const { failure, setFailure } = useSaveFailure();
  const [deleting, setDeleting] = useState(false);
  const read = readPolicy(draft, today, opened);

  const edit = (changes: Partial<PolicyDraft>) => {
    setDraft({ ...draft, ...changes });
    setFailure(undefined);
  };
  const editIssued = (changes: Partial<NonNullable<PolicyDraft['issued']>>) =>
    draft.issued && edit({ issued: { ...draft.issued, ...changes } });
  // An empty field shows its error only once saving was tried; one of invisible characters alone is
  // empty, as in 6b, 6c and 6e (DR6-150, DR6-173).
  const shown = (text: string) => attempted || normalizeText(text) !== '';

  const submittedDateError =
    shown(draft.submittedDate) && !read.submittedDate.ok
      ? t(`date.error.${read.submittedDate.error}`)
      : undefined;
  const submittedFypError = shown(draft.submittedFyp)
    ? fypRefusal(read.submittedFyp, draft.submittedFyp)
    : undefined;
  const issuedDateError =
    draft.issued && read.issuedDate && shown(draft.issued.date)
      ? issuedDateMessage(read.issuedDate, read.submittedDate.ok ? read.submittedDate.date : null)
      : undefined;
  const issuedFypError =
    draft.issued && read.issuedFyp && shown(draft.issued.fyp)
      ? fypRefusal(read.issuedFyp, draft.issued.fyp)
      : undefined;
  const cancelledError =
    draft.cancelled != null && read.cancelledDate && shown(draft.cancelled)
      ? cancelledDateMessage(read.cancelledDate)
      : undefined;
  const rmError = attempted && rmId === '' ? t('error.RM_REQUIRED') : undefined;
  const errorCount = [
    submittedDateError,
    submittedFypError,
    issuedDateError,
    issuedFypError,
    cancelledError,
    rmError,
  ].filter(Boolean).length;

  const save = () => {
    setAttempted(true);
    const values = read.policy;
    if (!values || rmId === '') return;
    try {
      app.run((db) => {
        if (!saved) {
          const { submittedDate, submittedFyp } = values;
          return submitPolicy(db, { customerId: customer.id, rmId, submittedDate, submittedFyp });
        }
        if (mode.kind === 'edit') return updatePolicy(db, saved.id, values);
        // An issue draft that reads always has its day and FYP.
        return issuePolicy(db, saved.id, {
          issuedDate: values.issuedDate!,
          issuedFyp: values.issuedFyp!,
        });
      });
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  if (deleting && saved) {
    return (
      <DeletePolicyDialog
        policy={saved}
        customer={customer}
        onClose={() => setDeleting(false)}
        onDeleted={onClose}
      />
    );
  }

  const issuedRead = read.issuedDate?.ok ? read.issuedDate : null;
  const issuedFyp = read.issuedFyp?.ok ? read.issuedFyp.amount : null;
  const change = mode.kind === 'edit' ? policyChange(mode.policy, read) : null;
  const rm = people.find((person) => person.id === saved?.rmId);
  // The cancellation day of 8d (huy-hd.html #edit): "Bỏ hủy" empties it until "Hoàn lại".
  const cancelledOn = mode.kind === 'edit' ? mode.policy.cancelledDate : null;
  const issuedFypRead =
    issuedFyp === null
      ? undefined
      : change?.fromSubmitted
        ? t('policyForm.fromSubmitted', {
            read: amountRead(issuedFyp),
            diff: formatAmountDelta(change.fromSubmitted),
          })
        : amountRead(issuedFyp);
  // The cancelled FYP of a policy that stays cancelled is this one (huy-hd.html #edit).
  const issuedFypHint =
    issuedFypRead && draft.cancelled != null
      ? t('policyForm.cancelledFypRead', { read: issuedFypRead })
      : issuedFypRead;

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={
        mode.kind === 'edit'
          ? t('policyForm.editTitle', { customer: masked.name(customer.name) })
          : t(saved ? 'policyForm.issueTitle' : 'policyForm.newTitle')
      }
      subtitle={
        mode.kind === 'edit'
          ? mode.policy.cancelledDate
            ? policyStatusText(mode.policy)
            : t('policyForm.editSub', {
                status: policyStatusText(mode.policy),
                date: formatDate(mode.policy.issuedDate ?? mode.policy.submittedDate),
              })
          : saved
            ? t('policyForm.sub', {
                customer: masked.name(customer.name),
                date: formatDate(saved.submittedDate),
                fyp: formatAmountCompact(saved.submittedFyp),
              })
            : t('policyForm.newSub', { customer: masked.name(customer.name), code: customer.code })
      }
      onClose={onClose}
      onSubmit={save}
      actions={
        mode.kind === 'edit' ? (
          <>
            <Button className="mr-auto" onClick={() => setDeleting(true)}>
              {t('policyForm.delete')}
            </Button>
            <Actions onClose={onClose} save={t('policyForm.editSave')} />
          </>
        ) : (
          <Actions onClose={onClose} save={t(saved ? 'policyForm.issueSave' : 'policyForm.save')} />
        )
      }
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <InvalidAlert count={attempted ? errorCount : 0} />
      {mode.kind !== 'issue' && (
        <>
          {mode.kind === 'new' && (
            <SelectField
              label={t('policyForm.rm')}
              value={rmId}
              options={rmOptions(people, teams)}
              onChange={(value) => {
                setRmId(value);
                setFailure(undefined);
              }}
              error={rmError}
              required
            />
          )}
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label={t('policyForm.submittedDate')}
              value={draft.submittedDate}
              onChange={(submittedDate) => edit({ submittedDate })}
              error={submittedDateError}
              hint={read.submittedDate.ok ? dateRead(read.submittedDate.date) : undefined}
              required
              autoFocus={mode.kind === 'new'}
            />
            <MoneyField
              label={t('policyForm.submittedFyp')}
              value={draft.submittedFyp}
              onChange={(submittedFyp) => edit({ submittedFyp })}
              refusal={submittedFypError}
              hint={read.submittedFyp.ok ? amountRead(read.submittedFyp.amount) : undefined}
              required
            />
          </div>
          {mode.kind === 'new' && caseSize !== null && (
            <span className="text-xs text-fg-3">
              {t('policyForm.caseSizeHelp', { amount: formatAmountCompact(caseSize) })}
            </span>
          )}
        </>
      )}
      {draft.issued && (
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={t('policyForm.issuedDate')}
            value={draft.issued.date}
            onChange={(date) => editIssued({ date })}
            error={issuedDateError}
            hint={issuedRead ? issuedDateRead(issuedRead) : undefined}
            required
            autoFocus={mode.kind === 'issue'}
          />
          <MoneyField
            label={t(mode.kind === 'edit' ? 'policyForm.issuedFyp' : 'policyForm.issuedFypDefault')}
            value={draft.issued.fyp}
            onChange={(fyp) => editIssued({ fyp })}
            refusal={issuedFypError}
            hint={issuedFypHint}
            required
          />
        </div>
      )}
      {/* Only across months, as mockup 8b: in one month there is nothing to tell apart. */}
      {mode.kind === 'issue' &&
        issuedRead &&
        read.submittedDate.ok &&
        monthOf(read.submittedDate.date) !== monthOf(issuedRead.date) && (
          <p className={`${ALERT} border-info`}>
            {t('policyForm.months', {
              submitted: monthOf(read.submittedDate.date),
              issued: monthOf(issuedRead.date),
            })}
          </p>
        )}
      {cancelledOn && (
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {draft.cancelled != null ? (
              <TextField
                label={t('policyForm.cancelledDate')}
                value={draft.cancelled}
                onChange={(cancelled) => edit({ cancelled })}
                error={cancelledError}
                hint={read.cancelledDate?.ok ? cancelledDateRead(read.cancelledDate) : undefined}
                required
              />
            ) : (
              <TextField
                label={t('policyForm.cancelledDate')}
                value={t('policyForm.notCancelled')}
                onChange={() => undefined}
                hint={t('policyForm.undoneRead')}
                disabled
              />
            )}
          </div>
          <Button
            className="mt-6"
            onClick={() =>
              edit({ cancelled: draft.cancelled == null ? opened.draft.cancelled : null })
            }
          >
            {draft.cancelled == null
              ? t('policyForm.keepCancel', { date: formatDate(cancelledOn) })
              : t('policyForm.undoCancel')}
          </Button>
        </div>
      )}
      {change && change.effects.length > 0 && (
        <EffectBlock
          lines={change.effects.map((effect) => effectText(effect, rm?.name))}
          note={change.note}
        />
      )}
    </Dialog>
  );
}

/**
 * "Ảnh hưởng chỉ số" (8d; huy-hd.html #effect): one line per month and metric, one per count
 * moved, keyed by its words; then what stays as it was, lighter.
 */
function EffectBlock({ lines, note }: { lines: readonly string[]; note: string | null }) {
  return (
    <dl className="m-0 flex gap-3 tabular-nums">
      <dt className="shrink-0 text-fg-3">{t('policyForm.effect')}</dt>
      <dd className="m-0 flex flex-col gap-0.5">
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
        {note && <small className="text-xs text-fg-3">{note}</small>}
      </dd>
    </dl>
  );
}

/**
 * Mockup huy-hd.html #cancel: the cancellation day (today to start with), the cancelled FYP as a
 * locked field, and what the metrics of the RM do, before "Hủy HĐ"; the toast after it says the
 * number and where to undo it. Undoing and changing the day are in 8d.
 */
export function CancelPolicyDialog({
  customer,
  policy,
  people,
  onClose,
}: {
  customer: CustomerRecord;
  policy: Policy;
  people: readonly Person[];
  onClose: () => void;
}) {
  const app = useAppData();
  const masked = useMasked();
  const toast = useToast();
  const today = app.today();
  // The day it opened on: left as filled in, it reads in that year past New Year (DR6-38).
  const [opened] = useState(() => ({ text: dayText(today, today), on: today }));
  const [text, setText] = useState(opened.text);
  const { failure, setFailure } = useSaveFailure();
  // Only an issued policy has the button (golden mục 4.4 point 6).
  const issuedDate = policy.issuedDate!;
  const fyp = policy.issuedFyp!;
  const read = readCancelledDate(text, text === opened.text ? opened.on : today, issuedDate);
  const rm = people.find((person) => person.id === policy.rmId)?.name;
  const change = read.ok ? cancelChange(policy, read.date) : null;

  const save = () => {
    if (!read.ok) return;
    try {
      app.run((db) => cancelPolicy(db, policy.id, read.date));
      const revenue = change?.effects.find((effect) => effect.kind === 'fyp');
      toast.show({
        text: joinParts([t('cancelForm.done'), revenue && effectText(revenue, rm)]),
        detail: t('cancelForm.doneUndo'),
      });
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={t('policies.cancel')}
      subtitle={t('cancelForm.sub', {
        customer: masked.name(customer.name),
        date: formatDate(issuedDate),
        fyp: formatAmountCompact(fyp),
      })}
      onClose={onClose}
      onSubmit={save}
      actions={
        <>
          <Button onClick={onClose}>{t('cancelForm.close')}</Button>
          <Button type="submit" variant="danger" disabled={!read.ok}>
            {t('policies.cancel')}
          </Button>
        </>
      }
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={t('policyForm.cancelledDate')}
          value={text}
          onChange={(value) => {
            setText(value);
            setFailure(undefined);
          }}
          error={read.ok ? undefined : cancelledDateMessage(read)}
          hint={read.ok ? cancelledDateRead(read) : undefined}
          required
          autoFocus
        />
        <TextField
          label={t('cancelForm.fyp')}
          value={formatAmount(fyp)}
          onChange={() => undefined}
          hint={t('cancelForm.fypRead', { amount: formatAmountCompact(fyp) })}
          disabled
        />
      </div>
      {change && (
        <EffectBlock
          lines={change.effects.map((effect) => effectText(effect, rm))}
          note={change.note}
        />
      )}
      <span className="text-xs text-fg-3">{t('cancelForm.help')}</span>
    </Dialog>
  );
}

/**
 * Why a cancellation day is refused: before the issue in the words of the command's code (B1a,
 * `CANCELLED_BEFORE_ISSUED`), any other as every date field words it.
 */
function cancelledDateMessage(read: CancelledDateResult) {
  if (read.ok) return undefined;
  return read.error === 'beforeIssued'
    ? t('error.CANCELLED_BEFORE_ISSUED', { date: formatDate(read.issued) })
    : t(`date.error.${read.error}`);
}

function cancelledDateRead(read: Extract<CancelledDateResult, { ok: true }>) {
  const day = dateRead(read.date);
  if (read.daysAfter === null) return day;
  return read.daysAfter === 0
    ? t('policyForm.cancelSameDay', { read: day })
    : t('policyForm.cancelDaysAfter', { read: day, n: read.daysAfter });
}

function issuedDateMessage(read: IssuedDateResult, submitted: CalendarDate | null) {
  if (read.ok) return undefined;
  if (read.error === 'beforeSubmitted') {
    return t('policyForm.beforeSubmitted', {
      date: formatDate(read.date),
      submitted: submitted ? formatDate(submitted) : '',
    });
  }
  // A policy that stays cancelled keeps its issue: how to do it otherwise (golden mục 4.4 point 5).
  if (read.error === 'afterCancelled') {
    return t('policyForm.afterCancelled', {
      date: formatDate(read.date),
      when: formatDate(read.cancelled),
    });
  }
  if (read.error === 'cancelled') return t('policyForm.issueCancelled');
  return t(`date.error.${read.error}`);
}

function issuedDateRead(read: Extract<IssuedDateResult, { ok: true }>) {
  const day = dateRead(read.date);
  if (read.daysAfter === null) return day;
  return read.daysAfter === 0
    ? t('policyForm.sameDay', { read: day })
    : t('policyForm.daysAfter', { read: day, n: read.daysAfter });
}

/** Deleting a policy is soft (D4); the customer's stage stays. */
function DeletePolicyDialog({
  policy,
  customer,
  onClose,
  onDeleted,
}: {
  policy: Policy;
  customer: CustomerRecord;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const app = useAppData();
  const masked = useMasked();
  const undo = useTrashUndo();
  const { failure, setFailure } = useSaveFailure();
  const remove = () => {
    try {
      app.run((db) => softDeletePolicy(db, policy.id));
      undo('policy', policy.id);
      onDeleted();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };
  return (
    <Dialog
      closeLabel={t('dialog.close')}
      size="confirm"
      title={t('policyDelete.title', { date: formatDate(policy.submittedDate) })}
      subtitle={t('policyDelete.sub', {
        customer: masked.name(customer.name),
        fyp: formatAmountCompact(policy.submittedFyp),
      })}
      onClose={onClose}
      onSubmit={remove}
      actions={
        <>
          <Button onClick={onClose}>{t('customerForm.cancel')}</Button>
          <Button type="submit" variant="danger">
            {t('policyDelete.confirm')}
          </Button>
        </>
      }
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <p className="m-0 text-fg-2">
        {t(policy.cancelledDate ? 'policyDelete.bodyCancelled' : 'policyDelete.body')}
      </p>
      <p className={`${ALERT} border-info`}>{t('policyDelete.soft')}</p>
    </Dialog>
  );
}
