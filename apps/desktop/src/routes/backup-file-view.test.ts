import { backupTooLarge, DbError, MAX_BACKUP_BYTES, MAX_BACKUP_MB } from '@p2c/db';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { ExportedBackup } from '../data/app-data';
import { t, tIn } from '../i18n';
import { createBackgroundJobs } from '../shell/background-jobs';
import {
  backupBlock,
  backupText,
  exportFailedText,
  fileRefusal,
  oversized,
  refusedDialog,
} from './backup-file-view';
import { runBackup, type BackupNotice } from './SettingsBackup';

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

// DR6-217: `Blob.text` reads bytes that are not UTF-8 as U+FFFD, and the rest is still a backup.
describe('backupText', () => {
  const bytesOf = (text: string) => [...new TextEncoder().encode(text)];

  it.each([
    ['a byte UTF-8 never has', [...bytesOf('{"name":"S'), 0xff, ...bytesOf('o Mai"}')]],
    ['é as Windows-1252 writes it', [...bytesOf('{"name":"Ren'), 0xe9, ...bytesOf('"}')]],
    ['a letter cut in the middle', [...bytesOf('{"name":"Hà').slice(0, -1), ...bytesOf('"}')]],
  ])('refuses as damaged a file with %s', async (_, bytes) => {
    const file = new Blob([new Uint8Array(bytes)]);
    await expect(backupText(file)).rejects.toMatchObject({ code: 'BACKUP_INVALID' });
  });

  // Saved again by Windows PowerShell 5.1: Edge's `Blob.text` obeys the mark, Node's does not.
  it.each([0xff, 0xfe])('refuses as damaged a file in UTF-16, first byte %i', async (first) => {
    const file = new Blob([new Uint8Array([first])]);
    const inEdge = Object.assign(file, { text: () => Promise.resolve('{') });
    await expect(backupText(inEdge)).rejects.toMatchObject({ code: 'BACKUP_INVALID' });
  });

  it.each(['Hừng Đông · Nguyễn Ánh 🌅', 'S\u{FFFD}o Mai, as typed'])(
    'reads %s as it was written, without the BOM a file may start with',
    async (text) => {
      expect(await backupText(new Blob([text]))).toBe(text);
      expect(await backupText(new Blob(['\u{FEFF}', text]))).toBe(text);
    },
  );

  it('a read that fails goes out as it is, not as a damaged file', async () => {
    const gone = new DOMException('The file could not be read.', 'NotFoundError');
    const fails = () => Promise.reject(gone);
    const slice = () => Object.assign(new Blob(), { arrayBuffer: fails });
    for (const failing of [{ text: fails }, { slice }, { arrayBuffer: fails }]) {
      const file = Object.assign(new Blob(['\u{FFFD}']), failing);
      await expect(backupText(file)).rejects.toBe(gone);
    }
  });

  it('no memory to decode goes out as it is, not as a damaged file', async () => {
    const refused = new RangeError('Array buffer allocation failed');
    // `Blob.text` of Node decodes with a TextDecoder too: the text is given, so that only ours fails.
    const text = () => Promise.resolve('\u{FFFD}');
    const file = Object.assign(new Blob(['\u{FFFD}']), { text });
    onTestFinished(() => void vi.restoreAllMocks());
    vi.spyOn(TextDecoder.prototype, 'decode').mockImplementation(() => {
      throw refused;
    });
    await expect(backupText(file)).rejects.toBe(refused);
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

  it('a file over the limit: large data goes by a .db copy, which replaces all the data here (ADR-0020)', () => {
    const { help, params } = refusedDialog(backupTooLarge());
    const vietnamese = tIn('vi', help, params);
    expect(vietnamese).toContain('có thể là backup của dữ liệu lớn');
    expect(vietnamese).toContain('thư mục backups của thư mục dữ liệu');
    expect(vietnamese).toContain('project2c.db');
    expect(vietnamese).toContain('thay toàn bộ dữ liệu đang có ở máy này');
    expect(vietnamese).toMatch(/ Dữ liệu hiện tại không bị đổi\.$/);
    expect(vietnamese).not.toContain('nhỏ hơn');
    const english = tIn('en', help, params);
    expect(english).toContain('may be a backup of a large');
    expect(english).toContain('backups folder of the data folder');
    expect(english).toContain('project2c.db');
    expect(english).toContain('replaces all the data on this computer');
    expect(english).toMatch(/ Your current data has not changed\.$/);
    expect(english).not.toContain('smaller');
  });
});

describe('backupBlock (T-648, DS-102)', () => {
  it('blocks as read while reading or awaiting 10a / 10b, as backup while exporting', () => {
    expect(backupBlock(true, false, false)).toBe('read');
    expect(backupBlock(false, true, false)).toBe('read');
    expect(backupBlock(false, true, true)).toBe('read');
    expect(backupBlock(false, false, true)).toBe('backup');
    expect(backupBlock(false, false, false)).toBeUndefined();
  });
});

describe('runBackup (T-648, DS-102)', () => {
  const exported: ExportedBackup = {
    name: 'project2c-20260915-0930.p2cbackup',
    text: '{}',
    size: 2048,
    path: 'C:\\Project2C-data\\exports\\project2c-20260915-0930.p2cbackup',
  };
  const clock = () => new Date('2026-09-15T09:30:00Z');

  it('reports exported and failed notices while the data generation stays the same', async () => {
    const jobs = createBackgroundJobs(clock);
    const notices: (BackupNotice | null)[] = [];
    const onNotice = (notice: BackupNotice | null) => void notices.push(notice);
    await runBackup(
      { generation: () => 1, exportBackup: () => Promise.resolve(exported) },
      jobs,
      onNotice,
    );
    expect(notices).toEqual([
      null,
      { kind: 'exported', where: exported.path, size: exported.size, inFolder: true },
    ]);
    notices.length = 0;
    await runBackup(
      { generation: () => 1, exportBackup: () => Promise.reject(new Error('disk full')) },
      jobs,
      onNotice,
    );
    expect(notices).toEqual([null, { kind: 'failed', message: t('settings.backup.exportFailed') }]);
  });

  it('drops its exported or failed notice when the data was replaced while it ran', async () => {
    const jobs = createBackgroundJobs(clock);
    let generation = 1;
    let finish!: (value: ExportedBackup) => void;
    const notices: (BackupNotice | null)[] = [];
    const onNotice = (notice: BackupNotice | null) => void notices.push(notice);
    const running = runBackup(
      {
        generation: () => generation,
        exportBackup: () => new Promise((resolve) => (finish = resolve)),
      },
      jobs,
      onNotice,
    );
    expect(jobs.busy('backup')).toBe(true);
    generation = 2;
    const imported: BackupNotice = {
      kind: 'imported',
      exportedAt: '2026-09-15T09:00:00.000Z',
      backup: undefined,
    };
    notices.push(imported);
    finish(exported);
    await running;
    expect(jobs.busy('backup')).toBe(false);
    expect(notices).toEqual([null, imported]);

    let fail!: (error: unknown) => void;
    notices.length = 0;
    const failing = runBackup(
      {
        generation: () => generation,
        exportBackup: () => new Promise((_, reject) => (fail = reject)),
      },
      jobs,
      onNotice,
    );
    generation = 3;
    fail(new Error('disk full'));
    await failing;
    expect(jobs.busy('backup')).toBe(false);
    expect(notices).toEqual([null]);
  });
});
