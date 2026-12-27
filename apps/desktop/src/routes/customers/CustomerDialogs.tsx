import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  changeStageManually,
  countCustomerRecords,
  createCustomer,
  DbError,
  listPeople,
  listTeams,
  previewCustomerProfile,
  previewHandover,
  softDeleteCustomer,
  updateCustomerProfile,
  type BirthDate,
  type CustomerRecord,
  type Database,
  type Gender,
  type ProfileKycPreview,
} from '@p2c/db';
import {
  CLOSED_STAGES,
  PIPELINE_STAGES,
  formatNumber,
  formatDate,
  isPipelineStage,
  normalizeText,
  type CalendarDate,
  type CustomerStage,
  type PipelineStage,
} from '@p2c/domain';
import { Button, Choices, Dialog, SelectField, TextField } from '@p2c/ui';
import { useAppData, useDatabase, useQuery } from '../../data/AppDataContext';
import { errorMessage, t } from '../../i18n';
import { appLanguage } from '../../i18n/language';
import { useMasked } from '../../shell/NameMask';
import { rmOptions } from '../../shell/scope';
import { useTrashUndo } from '../../shell/Toasts';
import { ALERT } from '../classes';
import { dateRead } from '../date-text';
import { stageBadge } from '../stage-badge';
import {
  ageOn,
  allowedStages,
  birthLabel,
  birthRead,
  parseBirthDate,
  parseRecordDate,
  stageDirection,
} from './customers-view';

type Field = 'name' | 'rm' | 'birth' | 'date' | 'gender';
type Errors = Partial<Record<Field, string>>;

const readRms = (db: Database) => rmOptions(listPeople(db), listTeams(db));

export function Actions({ onClose, save }: { onClose: () => void; save: string }) {
  return (
    <>
      <Button onClick={onClose}>{t('customerForm.cancel')}</Button>
      <Button type="submit" variant="primary">
        {save}
      </Button>
    </>
  );
}

/**
 * A quick date field defaulting to today (or `initial`), showing the day it understood (mockup
 * `.read`); a day after today is refused.
 */
export function useDateField(today: CalendarDate, initial: CalendarDate = today) {
  const [text, setText] = useState(formatDate(initial));
  const parsed = parseRecordDate(text, today);
  return {
    text,
    setText,
    parsed,
    hint: parsed.ok ? dateRead(parsed.date) : undefined,
    error: parsed.ok ? undefined : t(`date.error.${parsed.error}`),
  };
}

/** Mockup 5b: how many fields to fix, above the form; each error stays under its field. */
export function InvalidAlert({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p role="alert" className={`${ALERT} flex flex-col border-danger`}>
      <b className="text-danger">{t('form.invalid', { count })}</b>
      <span className="text-fg-3">{t('form.nothingSaved')}</span>
    </p>
  );
}

/**
 * The red box a dialog shows when saving failed or its form cannot be read. It sits at the top of
 * the dialog and Lưu at its foot, so in a dialog that scrolls it comes into view as it shows, and
 * takes the focus unless a field has it (DR6-189); again at each save that failed, its message a
 * new node of `useSaveFailure` each time, the same words or not (T-584, T-622). A field keeping the
 * focus is brought back into view after it, the box as much as the room left allows (DS-89).
 */
export function FailureAlert({ children }: { children: ReactNode }) {
  const box = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const alert = box.current;
    if (!alert) return;
    alert.scrollIntoView({ block: 'nearest' });
    const field = document.activeElement;
    if (field?.matches('input, textarea, select')) field.scrollIntoView({ block: 'nearest' });
    else alert.focus({ preventScroll: true });
  }, [children]);
  return (
    <p ref={box} tabIndex={-1} role="alert" className={`${ALERT} border-danger text-danger`}>
      {children}
    </p>
  );
}

/**
 * The failure of a dialog's last save, shown in a `FailureAlert` until a field changes: `edit`
 * wraps a field's setter so that typing clears it. A new node at each save that failed, its words
 * the same or not, so that the alert comes into view and takes the focus again (T-584).
 */
export function useSaveFailure() {
  const [failure, setShown] = useState<ReactNode>();
  const setFailure = useCallback(
    (text: string | undefined) => setShown(text === undefined ? undefined : <>{text}</>),
    [],
  );
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setFailure(undefined);
    };
  return { failure, setFailure, edit };
}

/**
 * Mockup 5c: what saving the profile records in KYC, worked out by the same code that records it;
 * null when it records nothing or the birth date / gender cannot be saved as typed.
 */
function useKycPreview(
  customer: CustomerRecord | undefined,
  birthDate: BirthDate | null | undefined,
  gender: Gender | null,
): ProfileKycPreview | null {
  const db = useDatabase();
  if (!customer || birthDate === undefined) return null;
  try {
    return previewCustomerProfile(db, customer.id, { birthDate, gender }, appLanguage());
  } catch (error) {
    // Clearing a birth date or gender, or a date out of range: saving reports it.
    if (error instanceof DbError || error instanceof RangeError) return null;
    throw error;
  }
}

/** Mockup 5c: how many planned appointments saving hands over to the RM picked (T-233). */
function useHandover(customer: CustomerRecord | undefined, rmId: string): number {
  const db = useDatabase();
  if (!customer || !rmId) return 0;
  try {
    return previewHandover(db, customer.id, rmId);
  } catch (error) {
    // The customer deleted from this dialog (5f) is read once more before it closes.
    if (error instanceof DbError) return 0;
    throw error;
  }
}

function KycPreview({ preview }: { preview: ProfileKycPreview }) {
  const chip = 'rounded-control-sm border border-border px-1 text-xs';
  return (
    <div role="status" className={`${ALERT} border-info`}>
      <b className="block">{t('customerForm.kycTitle')}</b>
      {t('customerForm.kycSource')} <span className={chip}>{t('customerForm.kycSystem')}</span>{' '}
      {t('customerForm.kycFacts', { note: preview.note })}{' '}
      {/* A space of text after each chip, not a margin: read aloud, a chip does not run into the
          next one nor into the sentence after them (DR6-187). */}
      {preview.facts.map(({ field, value }) => (
        <Fragment key={field}>
          <span className={chip}>{`${field} = ${String(value)}`}</span>{' '}
        </Fragment>
      ))}
      {t(preview.newVersion ? 'customerForm.kycNewVersion' : 'customerForm.kycSameVersion')}
    </div>
  );
}

/**
 * Mockup 5a–5c: a new customer (`customer` omitted), starting on `defaultRmId` and given to
 * `onCreated` once saved, or the profile of one, which "Xóa KH…" deletes (5f) before `onDeleted`.
 */
export function CustomerFormDialog({
  customer,
  defaultRmId,
  onClose,
  onCreated,
  onDeleted,
}: {
  customer?: CustomerRecord;
  defaultRmId?: string;
  onClose: () => void;
  onCreated?: (created: CustomerRecord) => void;
  onDeleted?: () => void;
}) {
  const data = useAppData();
  const today = data.today();
  const rms = useQuery(readRms);
  const [name, setName] = useState(customer?.name ?? '');
  const [rmId, setRmId] = useState(customer?.rmId ?? defaultRmId ?? '');
  const [birthText, setBirthText] = useState(
    customer?.birthDate ? birthLabel(customer.birthDate) : '',
  );
  const [gender, setGender] = useState<Gender | 'UNKNOWN'>(customer?.gender ?? 'UNKNOWN');
  const [stage, setStage] = useState<PipelineStage>('N4');
  const date = useDateField(today);
  const [errors, setErrors] = useState<Errors>({});
  const { failure, setFailure } = useSaveFailure();
  const [deleting, setDeleting] = useState(false);
  const masked = useMasked();
  const edit =
    <T,>(field: Field, set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setErrors((prev) => ({ ...prev, [field]: undefined }));
      setFailure(undefined);
    };

  const birth = parseBirthDate(birthText, today);
  const profileGender = gender === 'UNKNOWN' ? null : gender;
  const kyc = useKycPreview(customer, birth.ok ? birth.birth : undefined, profileGender);
  const handover = useHandover(customer, rmId);
  const invalid = (['name', 'rm', 'birth', 'date'] as const).filter((f) => errors[f]).length;
  const birthHint =
    birth.ok && birth.birth
      ? 'month' in birth.birth
        ? t('customerForm.birthFull', {
            date: birthRead(birth.birth, appLanguage()),
            age: ageOn(birth.birth, today),
          })
        : t('customerForm.birthYear', {
            year: birth.birth.year,
            age: ageOn(birth.birth, today),
            now: today.year,
          })
      : undefined;

  const save = () => {
    // Empty as the command reads it: invisible characters and white space alone (DR-49, DR6-49).
    // The command gets the name as typed: it checks it can be stored first (DR6-109).
    const found: Errors = {};
    if (!normalizeText(name)) found.name = t('error.NAME_REQUIRED');
    if (!rmId) found.rm = t('error.RM_REQUIRED');
    if (!birth.ok) found.birth = t(`birth.error.${birth.error}`);
    if (!customer && !date.parsed.ok) found.date = date.error;
    setErrors(found);
    setFailure(undefined);
    if (Object.keys(found).length > 0 || !birth.ok) return;
    const profile = {
      name,
      rmId,
      birthDate: birth.birth,
      gender: profileGender,
    };
    try {
      // G-10: KYC writes the profile's note and gender in the language shown.
      if (customer) {
        data.run((db) => updateCustomerProfile(db, customer.id, profile, appLanguage()));
      } else {
        const record = { ...profile, stage, date: date.parsed.ok ? date.parsed.date : today };
        // Apart from the call below, which skips its argument too with no `onCreated` (DR6-213).
        const created = data.run((db) => createCustomer(db, record, appLanguage()));
        onCreated?.(created);
      }
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  if (deleting && customer) {
    return (
      <DeleteCustomerDialog
        customer={customer}
        onClose={() => setDeleting(false)}
        onDeleted={onDeleted ?? onClose}
      />
    );
  }

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={
        customer
          ? t('customerForm.editTitle', { name: masked.name(customer.name) })
          : t('customerForm.newTitle')
      }
      subtitle={
        customer
          ? t('customerForm.editSub', { code: customer.code, stage: t(`stage.${customer.stage}`) })
          : t('customerForm.newSub')
      }
      onClose={onClose}
      onSubmit={save}
      actions={
        <>
          {customer && (
            <Button className="mr-auto" onClick={() => setDeleting(true)}>
              {t('customerForm.delete')}
            </Button>
          )}
          <Actions
            onClose={onClose}
            save={t(customer ? 'customerForm.save' : 'customerForm.create')}
          />
        </>
      }
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <InvalidAlert count={invalid} />
      <TextField
        label={t('customerForm.name')}
        value={name}
        onChange={edit('name', setName)}
        error={errors.name}
        required
        autoFocus
      />
      <SelectField
        label={t('customerForm.rm')}
        value={rmId}
        options={rms}
        placeholder={t('customerForm.rmPick')}
        onChange={edit('rm', setRmId)}
        error={errors.rm}
        help={customer ? t('customerForm.rmHelp') : undefined}
        required
      />
      {handover > 0 && (
        <p role="status" className={`${ALERT} border-info`}>
          {t('customerForm.handover', { count: handover })}
        </p>
      )}
      <TextField
        label={t('customerForm.birth')}
        value={birthText}
        onChange={edit('birth', setBirthText)}
        error={errors.birth}
        hint={birthHint}
      />
      <Choices
        label={t('customerForm.gender')}
        value={gender}
        onChange={edit('gender', setGender)}
        options={[
          { value: 'MALE', label: t('gender.MALE') },
          { value: 'FEMALE', label: t('gender.FEMALE') },
          { value: 'UNKNOWN', label: t('customerForm.genderUnknown') },
        ]}
      />
      {!customer && (
        <>
          <Choices
            label={t('customerForm.stage')}
            value={stage}
            onChange={setStage}
            options={PIPELINE_STAGES.map((s) => ({ value: s, label: stageBadge(s) }))}
            help={t('customerForm.stageHelp')}
            required
          />
          <TextField
            label={t('customerForm.date')}
            value={date.text}
            onChange={edit('date', date.setText)}
            error={errors.date}
            hint={date.hint}
            required
          />
        </>
      )}
      {kyc && <KycPreview preview={kyc} />}
      {!customer && <p className="m-0 text-xs text-fg-3">{t('customerForm.kycNote')}</p>}
    </Dialog>
  );
}

/**
 * Mockup 5f (trash.html 11f): the records the deletion hides, those of the customer not deleted on
 * their own, which restoring it brings back (TR-4). The deletion is soft (D4).
 */
function DeleteCustomerDialog({
  customer,
  onClose,
  onDeleted,
}: {
  customer: CustomerRecord;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const app = useAppData();
  const counts = useQuery(
    useCallback((db: Database) => countCustomerRecords(db, customer.id), [customer.id]),
  );
  const undo = useTrashUndo();
  const { failure, setFailure } = useSaveFailure();
  const masked = useMasked();
  const remove = () => {
    try {
      app.run((db) => softDeleteCustomer(db, customer.id));
      undo('customer', customer.id);
      onDeleted();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };
  const facts = [
    [
      t('customerDelete.appointments'),
      t('customerDelete.appointmentCounts', {
        total: counts.appointments,
        met: counts.met,
        n: counts.rf,
      }),
    ],
    [t('customerDelete.policies'), formatNumber(counts.policies)],
    // A number only: a purge of the trash deletes them for good (TR-9, TR-11; mockup 11f).
    [t('customerDelete.kyc'), formatNumber(counts.kycNotes)],
  ] as const;
  return (
    <Dialog
      closeLabel={t('dialog.close')}
      size="confirm"
      title={t('customerDelete.title', { name: masked.name(customer.name) })}
      subtitle={customer.code}
      onClose={onClose}
      onSubmit={remove}
      actions={
        <>
          <Button onClick={onClose}>{t('customerForm.cancel')}</Button>
          <Button type="submit" variant="danger">
            {t('customerDelete.confirm')}
          </Button>
        </>
      }
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <p className="m-0 text-fg-2">{t('customerDelete.body')}</p>
      <dl className="m-0 flex flex-col gap-1.5 tabular-nums">
        {facts.map(([term, value]) => (
          <div key={term} className="flex gap-3">
            <dt className="w-24 shrink-0 text-fg-3">{term}</dt>
            <dd className="m-0">{value}</dd>
          </div>
        ))}
      </dl>
      <p className={`${ALERT} border-info`}>{t('customerDelete.soft')}</p>
    </Dialog>
  );
}

/** Mockup 5d–5e: a manual stage change, which never counts as an RF. */
export function ChangeStageDialog({
  customer,
  since,
  onClose,
}: {
  customer: CustomerRecord;
  since: CalendarDate;
  onClose: () => void;
}) {
  const data = useAppData();
  const allowed = allowedStages(customer.stage);
  const closed = !isPipelineStage(customer.stage);
  const [to, setTo] = useState<CustomerStage | null>(null);
  const masked = useMasked();
  const direction = to && stageDirection(customer.stage, to);
  const date = useDateField(data.today());
  const [errors, setErrors] = useState<Errors>({});
  const { failure, setFailure } = useSaveFailure();

  const save = () => {
    if (!to || !date.parsed.ok) {
      setErrors({ date: date.error });
      setFailure(to ? undefined : t('stageForm.pick'));
      return;
    }
    const change = { to, date: date.parsed.date };
    try {
      data.run((db) => changeStageManually(db, customer.id, change));
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  const mark = (stage: CustomerStage) =>
    stage === customer.stage
      ? t('stageForm.current')
      : closed && stage === 'N3'
        ? t('stageForm.reopen')
        : '';

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={t('stageForm.title', { name: masked.name(customer.name) })}
      subtitle={t('stageForm.sub', {
        code: customer.code,
        stage: t(`stage.${customer.stage}`),
        date: formatDate(since),
      })}
      onClose={onClose}
      onSubmit={save}
      actions={<Actions onClose={onClose} save={t('stageForm.save')} />}
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <Choices
        label={t('stageForm.to')}
        value={to}
        onChange={(stage) => {
          setTo(stage);
          setErrors({});
          setFailure(undefined);
        }}
        options={[...PIPELINE_STAGES, ...CLOSED_STAGES].map((s) => ({
          value: s,
          disabled: !allowed.includes(s),
          label: (
            <>
              {stageBadge(s)}
              {mark(s) && ` ${mark(s)}`}
            </>
          ),
        }))}
        help={closed ? t('stageForm.closedHelp') : undefined}
        required
      />
      <TextField
        label={t('stageForm.date')}
        value={date.text}
        onChange={(value) => {
          date.setText(value);
          setErrors({});
          setFailure(undefined);
        }}
        error={errors.date}
        hint={date.hint}
        required
      />
      {/* Mockup 5d; not 5e: a closed customer reopens, which its help says counts no RF, or moves
          to the other closed stage. */}
      {!closed && (
        <p className={`${ALERT} border-warn`}>
          <b className="block">{t('stageForm.noRfTitle')}</b>
          {t('stageForm.noRfBody')}
        </p>
      )}
      {to && (
        <p className="m-0 flex items-center gap-1.5">
          {t('stageForm.after')} {stageBadge(customer.stage)} {t('sep.arrow')} {stageBadge(to)}
          {direction && ` ${t('sep.dot')} ${t(`stageForm.${direction}`)}`}
        </p>
      )}
    </Dialog>
  );
}
