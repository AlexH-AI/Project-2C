import { factCode, type ExtractedFact } from '@p2c/ai';
import { useId, useRef, useState } from 'react';
import {
  confirmKycFact,
  markKycConflict,
  normalizeKycValue,
  recordKycNote,
  resolveKycConflict,
  type CustomerRecord,
  type KycFactRecord,
  type KycNoteFact,
  type KycNoteRecord,
  type KycProfileRecord,
  type KycVersionRecord,
} from '@p2c/db';
import {
  currentFacts,
  evaluateKycGate,
  formatDate,
  KYC_FIELDS,
  kycFieldType,
  normalizeNote,
  normalizeText,
  resolveConflict,
  type CalendarDate,
  type KycField,
} from '@p2c/domain';
import { Button, Choices, Dialog, SelectField, TextField } from '@p2c/ui';
import { useAppData } from '../../data/AppDataContext';
import { errorMessage, joinParts, t, type MessageKey } from '../../i18n';
import { ReadDots, useMasked } from '../../shell/NameMask';
import { ALERT, BADGE } from '../classes';
import { Actions, FailureAlert, useDateField, useSaveFailure } from './CustomerDialogs';
import { factWords, yesNo } from './CustomerKyc';
import {
  currentFactRecords,
  kycAmountRead,
  nextVersionNumber,
  previewKycNote,
  refusalText,
  resolveKycOptions,
  type KycNotePreview,
  type MaterialCause,
} from './kyc-view';

/** Birth year and gender are set in the customer profile only (D2). */
const NOTE_FIELDS = (Object.keys(KYC_FIELDS) as KycField[]).filter(
  (field) => !KYC_FIELDS[field].fromProfile,
);

/** Why the box is ticked and locked: a cốt lõi trường changed, or the first version (CLR6-D11). */
const MATERIAL_TEXT = {
  core: 'kycNote.autoMaterial',
  first: 'kycNote.firstMaterial',
} as const satisfies Record<MaterialCause, MessageKey>;

function Material({
  auto,
  value,
  onChange,
}: {
  auto: MaterialCause | null;
  value: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        checked={auto !== null || value}
        disabled={auto !== null}
        onChange={(event) => onChange(event.target.checked)}
      />
      {t(auto ? MATERIAL_TEXT[auto] : 'kycNote.manualMaterial')}
    </label>
  );
}

/** Mockup 7a "Sau khi lưu": the version the save records, material or not. */
function NextVersion({
  preview,
  material,
  onMaterial,
}: {
  preview: Extract<KycNotePreview, { kind: 'version' }>;
  material: boolean;
  onMaterial: (on: boolean) => void;
}) {
  return (
    <div className={`${ALERT} flex flex-col gap-1 border-ok`}>
      <b>
        {t('kycNote.after', { number: preview.number })}
        {preview.material && ` ${t('sep.dot')} ${t('timeline.material')}`}
      </b>
      <Material auto={preview.auto} value={material} onChange={onMaterial} />
    </div>
  );
}

type FactMode = 'update' | 'conflict';

/**
 * Mockup 7b, 7c: what the trường holds, each value with its code, the value typed (an amount read
 * back), and update or conflict when the trường holds one.
 */
function FactValue({
  field,
  has,
  value,
  onText,
  onAnswer,
  onMode,
  hint,
}: {
  field: KycField;
  has: readonly KycFactRecord[];
  value: { readonly text: string; readonly answer: 'yes' | 'no' | null; readonly mode: FactMode };
  onText: (text: string) => void;
  onAnswer: (answer: 'yes' | 'no') => void;
  onMode: (mode: FactMode) => void;
  hint?: string;
}) {
  // What the trường holds describes the field of its new value too: a screen reader says it there,
  // not only further down, at "Trường đã có giá trị" (DR6-187).
  const currentId = useId();
  const masked = useMasked();
  const current = has.length > 0 ? currentId : undefined;
  return (
    <>
      {has.length > 0 && (
        <p id={currentId} className="m-0 text-xs wrap-anywhere text-warn tabular-nums">
          {/* Masked, its words read "đã ẩn", as everywhere they show as dots (T-584). */}
          <ReadDots
            text={t('kycNote.current', {
              values: has
                .map((fact) =>
                  t('kycNote.currentValue', {
                    value: factWords(field, fact.value, masked),
                    code: factCode(fact.seq),
                    date: formatDate(fact.confirmedDate),
                  }),
                )
                .join(t('sep.semicolon')),
            })}
          />
        </p>
      )}
      {kycFieldType(field) === 'boolean' ? (
        <Choices
          label={t('kycNote.value')}
          value={value.answer}
          onChange={onAnswer}
          options={[
            { value: 'yes', label: yesNo().yes },
            { value: 'no', label: yesNo().no },
          ]}
          help={hint}
          describedBy={current}
        />
      ) : (
        <TextField
          label={t('kycNote.value')}
          value={value.text}
          onChange={onText}
          describedBy={current}
          hint={joinParts([kycAmountRead(field, value.text), hint]) || undefined}
        />
      )}
      {has.length > 0 && (
        <Choices
          label={t('kycNote.mode')}
          value={value.mode}
          onChange={onMode}
          options={[
            { value: 'update', label: t('kycNote.update') },
            { value: 'conflict', label: t('kycNote.conflict') },
          ]}
          help={t('kycNote.modeHelp')}
        />
      )}
    </>
  );
}

/**
 * Mockup 7a–7c, 7e: a new KYC note and the facts confirmed from it, saved as one version. Opened
 * from a meeting's outcome (6c), it starts from the meeting's note and day.
 */
export function KycNoteDialog({
  customer,
  profile,
  versions,
  initialText = '',
  initialDate,
  onClose,
}: {
  customer: CustomerRecord;
  profile: KycProfileRecord;
  versions: readonly KycVersionRecord[];
  initialText?: string;
  initialDate?: CalendarDate;
  onClose: () => void;
}) {
  const data = useAppData();
  const masked = useMasked();
  const today = data.today();
  const [text, setText] = useState(initialText);
  const date = useDateField(today, initialDate);
  const [facts, setFacts] = useState<KycNoteFact[]>([]);
  // Its one select is Trường: where "Bỏ" hands the focus on before its row goes (DR6-83).
  const factsBox = useRef<HTMLDivElement>(null);
  const [field, setField] = useState<KycField | ''>('');
  const [value, setValue] = useState('');
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const [mode, setMode] = useState<FactMode>('update');
  const [material, setMaterial] = useState(false);
  const [errors, setErrors] = useState<{
    text?: string;
    date?: string;
    fact?: string;
  }>({});
  const { failure, setFailure } = useSaveFailure();

  const day = date.parsed.ok ? date.parsed.date : today;
  const preview = previewKycNote(profile, versions, facts, day, material);
  const has = field ? currentFactRecords(profile, field) : [];
  const boolean = field !== '' && kycFieldType(field) === 'boolean';
  const last = versions.at(-1);

  /** The fact's error, or none; the note's own fields keep theirs until they change. */
  const setFactError = (fact?: string) => {
    setErrors((prev) => ({ text: prev.text, date: prev.date, fact }));
    setFailure(undefined);
  };

  /** Picks a trường afresh: nothing typed or chosen for another one carries over (DR-21). */
  const pick = (next: KycField | '') => {
    setField(next);
    setValue('');
    setAnswer(null);
    setMode('update');
    setFactError();
  };

  const add = () => {
    if (!field) return setFactError(t('kycNote.error.field'));
    // Empty as the command reads it: invisible characters and white space alone (DR6-49).
    if (boolean ? answer === null : normalizeText(value) === '') {
      return setFactError(t('kycNote.error.value'));
    }
    const raw = boolean ? answer === 'yes' : value;
    // Said as 3f says it, from one place (review of PR 835).
    const refused = () => setFactError(refusalText(field, raw));
    let fact: KycNoteFact;
    try {
      fact = {
        field,
        value: normalizeKycValue(field, raw),
        conflict: has.length > 0 && mode === 'conflict',
      };
    } catch {
      return refused();
    }
    // A second fact on one trường replaces the first.
    const next = [...facts.filter((f) => f.field !== field), fact];
    if (previewKycNote(profile, versions, next, day, false).kind === 'refused') return refused();
    setFacts(next);
    pick('');
  };

  const save = () => {
    // Empty as the command reads it; the command gets the note as typed, which it checks can be
    // stored first (DR6-109).
    const empty = !normalizeNote(text);
    // A fact picked but not added yet would be lost: the note cannot be edited after saving.
    const pending = field ? t('kycNote.error.pending') : undefined;
    if (empty || !date.parsed.ok || pending) {
      setErrors({
        text: empty ? t('error.KYC_NOTE_EMPTY') : undefined,
        date: date.error,
        fact: pending,
      });
      setFailure(undefined);
      return;
    }
    const command = { text, date: date.parsed.date, facts, material };
    try {
      data.run((db) => recordKycNote(db, customer.id, command));
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={t('kycNote.title', { name: masked.name(customer.name) })}
      subtitle={
        last
          ? t('kycNote.sub', {
              code: customer.code,
              version: last.seq,
              date: formatDate(last.date),
            })
          : t('kycNote.subNoVersion', { code: customer.code })
      }
      onClose={onClose}
      onSubmit={save}
      actions={<Actions onClose={onClose} save={t('kycNote.save')} />}
    >
      {failure && <FailureAlert>{failure}</FailureAlert>}
      <TextField
        label={t('kycNote.text')}
        value={text}
        onChange={(next) => {
          setText(next);
          setErrors((prev) => ({ ...prev, text: undefined }));
          setFailure(undefined);
        }}
        error={errors.text}
        hint={t('kycNote.textHelp')}
        rows={3}
        required
        autoFocus
      />
      {/* Checked on Lưu, as the customer dialogs do (5b). */}
      <TextField
        label={t('kycNote.date')}
        value={date.text}
        onChange={(next) => {
          date.setText(next);
          setErrors((prev) => ({ ...prev, date: undefined }));
          setFailure(undefined);
        }}
        error={errors.date}
        hint={date.hint}
        required
      />
      <div ref={factsBox} className="flex flex-col gap-2 border-t border-border pt-3">
        <span id="kyc-note-facts" className="field-label">
          {t('kycNote.facts')}
        </span>
        <span className="text-xs text-fg-3">{t('kycNote.factsHelp')}</span>
        {facts.length > 0 && (
          <ul aria-labelledby="kyc-note-facts" className="m-0 flex list-none flex-col gap-1 p-0">
            {facts.map((fact) => (
              <li
                key={fact.field}
                className="flex items-center gap-2 rounded-control border border-border bg-surface-2 px-2 py-1"
              >
                <b className="flex-1">{t(`kycField.${fact.field}`)}</b>
                <span className="min-w-0 flex-1 wrap-anywhere">
                  <ReadDots text={factWords(fact.field, fact.value, masked)} />
                </span>
                <span className={`${BADGE} ${fact.conflict ? 'text-danger' : 'text-info'}`}>
                  {t(
                    fact.conflict
                      ? 'kycNote.badge.conflict'
                      : currentFacts(profile, fact.field).length > 0
                        ? 'kycNote.badge.update'
                        : 'kycNote.badge.new',
                  )}
                </span>
                <Button
                  aria-label={t('kycNote.removeLabel', { field: t(`kycField.${fact.field}`) })}
                  onClick={() => {
                    factsBox.current?.querySelector('select')?.focus();
                    setFacts(facts.filter((f) => f.field !== fact.field));
                  }}
                >
                  {t('kycNote.remove')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <SelectField
          label={t('kycNote.field')}
          value={field}
          options={NOTE_FIELDS.map((each) => ({ value: each, label: t(`kycField.${each}`) }))}
          placeholder={t('kycNote.fieldPick')}
          onChange={(next) => pick(next as KycField | '')}
        />
        {field && (
          <FactValue
            field={field}
            has={has}
            value={{ text: value, answer, mode }}
            onText={setValue}
            onAnswer={setAnswer}
            onMode={setMode}
          />
        )}
        {errors.fact && (
          <p role="alert" className="m-0 text-xs text-danger">
            {errors.fact}
          </p>
        )}
        <Button className="self-start" onClick={add}>
          {t('kycNote.add')}
        </Button>
      </div>
      {preview.kind === 'version' ? (
        <NextVersion preview={preview} material={material} onMaterial={setMaterial} />
      ) : (
        <p className="m-0 text-xs text-fg-3">{t('kycNote.noVersion')}</p>
      )}
    </Dialog>
  );
}

/** Mockup 7d: keep one value of a field in conflict; the others become history. */
export function ResolveKycDialog({
  customer,
  profile,
  versions,
  field,
  onClose,
}: {
  customer: CustomerRecord;
  profile: KycProfileRecord;
  versions: readonly KycVersionRecord[];
  field: KycField;
  onClose: () => void;
}) {
  const data = useAppData();
  const masked = useMasked();
  const [chosen, setChosen] = useState<string | null>(null);
  const [material, setMaterial] = useState(false);
  const { failure: error, setFailure: setError } = useSaveFailure();
  const { core, fromProfile } = KYC_FIELDS[field];
  const gate = chosen && evaluateKycGate(resolveConflict(profile, chosen).facts).state;

  const save = () => {
    if (!chosen) return setError(t('kycResolve.pick'));
    const command = { factId: chosen, date: data.today(), material };
    try {
      data.run((db) => resolveKycConflict(db, customer.id, command));
      onClose();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={t('kycResolve.title', { field: t(`kycField.${field}`) })}
      subtitle={joinParts([
        masked.name(customer.name),
        t(core ? 'kyc.conflict.core' : 'kyc.conflict.minor'),
      ])}
      onClose={onClose}
      onSubmit={save}
      actions={<Actions onClose={onClose} save={t('kycResolve.save')} />}
    >
      {error && <FailureAlert>{error}</FailureAlert>}
      <p className="m-0 text-fg-2">{t('kycResolve.body')}</p>
      <Choices
        label={t('kycResolve.values')}
        value={chosen}
        onChange={(id) => {
          setChosen(id);
          setError(undefined);
        }}
        options={resolveKycOptions(profile, field).map((option) => ({
          value: option.factId,
          disabled: option.disabled,
          label: (
            <span className="flex min-w-0 flex-col wrap-anywhere">
              <b>
                <ReadDots
                  text={t('kycResolve.value', { value: factWords(field, option.value, masked) })}
                />
              </b>
              <span className="text-xs text-fg-3 tabular-nums">
                {t(option.source === 'SYSTEM' ? 'kycResolve.systemSource' : 'kycResolve.source', {
                  code: option.code,
                  date: formatDate(option.confirmedDate),
                })}
              </span>
            </span>
          ),
        }))}
        help={fromProfile ? t('kycResolve.profileOnly') : undefined}
        required
      />
      <p className={`${ALERT} border-info`}>{t('kycResolve.hint')}</p>
      <Material auto={core ? 'core' : null} value={material} onChange={setMaterial} />
      {gate && (
        <p className="m-0">
          {t('kycResolve.after', { number: nextVersionNumber(versions), gate })}
        </p>
      )}
    </Dialog>
  );
}

/**
 * Mockup ai.html 3f: Xác nhận of an AI proposal (spec Phase 5 §8 item 3). The fact filled in from
 * the proposal, its value open to change, is saved on the note it came from by the commands the RM
 * uses: a new value, an update or a conflict (7c).
 */
export function ConfirmFactDialog({
  customer,
  profile,
  versions,
  note,
  proposal,
  onSaved,
  onClose,
}: {
  customer: CustomerRecord;
  profile: KycProfileRecord;
  versions: readonly KycVersionRecord[];
  note: KycNoteRecord;
  proposal: ExtractedFact;
  onSaved: () => void;
  onClose: () => void;
}) {
  const data = useAppData();
  const masked = useMasked();
  const today = data.today();
  const { field } = proposal;
  const proposed = proposal.value;
  const [text, setText] = useState(typeof proposed === 'boolean' ? '' : String(proposed));
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(
    typeof proposed === 'boolean' ? (proposed ? 'yes' : 'no') : null,
  );
  const [mode, setMode] = useState<FactMode>('update');
  const [material, setMaterial] = useState(false);
  const { failure: error, setFailure: setError, edit } = useSaveFailure();
  const has = currentFactRecords(profile, field);
  const boolean = kycFieldType(field) === 'boolean';
  const value = boolean ? answer === 'yes' : text;
  const empty = boolean ? answer === null : normalizeText(text) === '';
  const conflict = has.length > 0 && mode === 'conflict';
  const preview = previewKycNote(profile, versions, [{ field, value, conflict }], today, material);
  // What the save would be refused for, said while the value is typed, as 7a says it (review of PR
  // 469): a value the trường cannot hold, or a conflict with nothing to disagree with.
  const refusal = preview.kind === 'refused' && !empty ? refusalText(field, value) : null;

  const save = () => {
    if (empty) return setError(t('kycNote.error.value'));
    if (refusal) return;
    const command = { field, value, noteId: note.id, date: today, material };
    try {
      data.run((db) => (conflict ? markKycConflict : confirmKycFact)(db, customer.id, command));
      onSaved();
      onClose();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <Dialog
      closeLabel={t('dialog.close')}
      title={t('kycConfirm.title', { field: t(`kycField.${field}`) })}
      subtitle={t('kycConfirm.sub', { date: formatDate(note.createdDate) })}
      onClose={onClose}
      onSubmit={save}
      actions={<Actions onClose={onClose} save={t('kycConfirm.save')} />}
    >
      {error && <FailureAlert>{error}</FailureAlert>}
      <p className={`${ALERT} border-border`}>
        {t('kycConfirm.quote')}{' '}
        <b>
          <ReadDots text={t('kycConfirm.quoted', { value: masked.text(proposal.quote) })} />
        </b>
      </p>
      <FactValue
        field={field}
        has={has}
        value={{ text, answer, mode }}
        // A change to the value takes the failure of the last save away (DS-89).
        onText={edit(setText)}
        onAnswer={edit(setAnswer)}
        onMode={edit(setMode)}
        hint={t('kycConfirm.valueHelp')}
      />
      {refusal && (
        <p role="alert" className="m-0 text-xs text-danger">
          {refusal}
        </p>
      )}
      {preview.kind === 'version' && (
        <NextVersion preview={preview} material={material} onMaterial={setMaterial} />
      )}
    </Dialog>
  );
}
