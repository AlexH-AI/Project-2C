import { backupTooLarge, DbError, MAX_BACKUP_BYTES, MAX_BACKUP_MB } from '@p2c/db';
import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { exportFailedText, fileRefusal, oversized, refusedDialog } from './backup-file-view';

describe('fileRefusal', () => {
  it('names the two currencies of a file in another one as a sentence does', () => {
    const error = new DbError('BACKUP_CURRENCY_MISMATCH', { file: 'USD', expected: 'VND' });
    expect(fileRefusal(error)).toEqual({
      kind: 'otherCurrency',
      params: { file: 'USD', expected: 'VNĐ' },
    });
  });

  it('keeps the params of the other refusals, any other code being a file not of the app', () => {
    const tooNew = new DbError('SCHEMA_TOO_NEW', { version: 40, supported: 30 });
    expect(fileRefusal(tooNew)).toEqual({ kind: 'tooNew', params: { version: 40, supported: 30 } });
    expect(fileRefusal(new DbError('BACKUP_TOO_LARGE', { limitMb: 100 })).kind).toBe('tooLarge');
    expect(fileRefusal(new DbError('BACKUP_INVALID', { rule: 15 })).kind).toBe('invalid');
  });
});

describe('exportFailedText', () => {
  it('says data over the limit cannot be imported back, with the .db copy that can', () => {
    const text = exportFailedText(backupTooLarge());
    expect(text).toBe(t('settings.backup.exportTooLarge', { limitMb: MAX_BACKUP_MB }));
    expect(text).toContain(`lớn hơn ${MAX_BACKUP_MB} MB`);
  });

  it('asks to check the disk for any other failure, another DbError too', () => {
    const general = t('settings.backup.exportFailed');
    expect(exportFailedText(new Error('disk full'))).toBe(general);
    expect(exportFailedText('There is not enough space on the disk.')).toBe(general);
    expect(exportFailedText(new DbError('BACKUP_INVALID', { rule: 1 }))).toBe(general);
  });
});

describe('oversized', () => {
  it('refuses unread a file over the size an import reads, and only such a file', () => {
    expect(oversized({ size: MAX_BACKUP_BYTES })).toBeUndefined();
    expect(oversized({ size: MAX_BACKUP_BYTES + 1 })).toMatchObject({
      code: 'BACKUP_TOO_LARGE',
      params: { limitMb: MAX_BACKUP_MB },
    });
  });
});

describe('refusedDialog (10b)', () => {
  it('says why in its sentence and help; a file in another currency offers Thiết lập lại từ đầu', () => {
    const error = new DbError('BACKUP_CURRENCY_MISMATCH', { file: 'EUR', expected: 'VND' });
    expect(refusedDialog(error)).toEqual({
      message: 'settings.backup.otherCurrency',
      help: 'settings.backup.otherCurrencyHelp',
      params: { file: 'EUR', expected: 'VNĐ' },
      startOver: true,
    });
    expect(refusedDialog(new DbError('SCHEMA_TOO_NEW', { version: 40, supported: 30 }))).toEqual({
      message: 'settings.backup.tooNew',
      help: 'settings.backup.tooNewHelp',
      params: { version: 40, supported: 30 },
      startOver: false,
    });
    expect(refusedDialog(new DbError('BACKUP_INVALID'))).toMatchObject({
      message: 'settings.backup.invalid',
      startOver: false,
    });
  });
});
