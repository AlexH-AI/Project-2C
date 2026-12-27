import { backupTooLarge, DbError, MAX_BACKUP_BYTES } from '@p2c/db';
import type { CurrencyCode } from '@p2c/domain';
import { t, type MessageKey, type MessageParams } from '../i18n';
import { currencyName } from './money-view';

/*
 * A backup file refused (mockup 10b; ngon-ngu-tien-te.html `mismatchHtml`, `#wizard`): the same
 * reasons, read the same way, in Settings → Data and at the data step of the setup, each with its
 * own lines (review of PR 1885).
 */

/** Why a backup file cannot be used. */
export type FileRefusal = 'tooNew' | 'tooLarge' | 'otherCurrency' | 'invalid';

export interface RefusedFile {
  readonly kind: FileRefusal;
  readonly params: MessageParams | undefined;
}

/**
 * Why a file is refused, by the code of its `DbError`: newer than the app, over the size cap, in
 * another currency than the data, or not a backup of the app. A file in another currency names both
 * as a sentence does, `USD`, `VNĐ` (ADR-0018 §7).
 */
export function fileRefusal({ code, params }: DbError): RefusedFile {
  if (code === 'BACKUP_CURRENCY_MISMATCH') {
    const file = currencyName(params?.file as CurrencyCode);
    return {
      kind: 'otherCurrency',
      params: { file, expected: currencyName(params?.expected as CurrencyCode) },
    };
  }
  const kind =
    code === 'SCHEMA_TOO_NEW' ? 'tooNew' : code === 'BACKUP_TOO_LARGE' ? 'tooLarge' : 'invalid';
  return { kind, params };
}

/**
 * The refusal of a file over the size an import reads, before reading it: reading a file this big
 * would freeze the app (spec §6). `undefined` for a file within it.
 */
export const oversized = (file: { readonly size: number }): DbError | undefined =>
  file.size > MAX_BACKUP_BYTES ? backupTooLarge() : undefined;

/**
 * The text of a file within that size. Bytes that are not UTF-8 are refused as a damaged file:
 * `Blob.text` alone reads them as U+FFFD, and the names they were in would import with it (DR6-217).
 * A text with a U+FFFD may also hold one the user typed, so only then is the file read again, by a
 * decoder that tells the two apart. So is one that starts with FE or FF, as UTF-16 does and UTF-8
 * never: Edge's `Blob.text` reads it. A failed read goes out as it is.
 */
export async function backupText(file: Blob): Promise<string> {
  // Called as the file is picked, before any wait: the e2e cases that hold a read hold this one.
  const text = await file.text();
  const [first = 0] = new Uint8Array(await file.slice(0, 1).arrayBuffer());
  if (first < 0xfe && !text.includes('\u{FFFD}')) return text;
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (error) {
    throw error instanceof TypeError ? new DbError('BACKUP_INVALID') : error;
  }
}

/**
 * The notice of a "Xuất backup" that failed. Data over the limit is never written, as no import
 * would read the file back (DR6-179): the sentence leads to the `.db` copies of `backups\`. Any
 * other failure asks to check the disk.
 */
export const exportFailedText = (error: unknown): string =>
  error instanceof DbError && error.code === 'BACKUP_TOO_LARGE'
    ? t('settings.backup.exportTooLarge', error.params)
    : t('settings.backup.exportFailed');

export interface RefusedDialogText {
  readonly message: MessageKey;
  readonly help: MessageKey;
  readonly params: MessageParams | undefined;
  /** A file in another currency: Thiết lập lại từ đầu… is the way to use it. */
  readonly startOver: boolean;
}

/** Dialog 10b of Settings → Data: what it says, and whether it offers Thiết lập lại từ đầu. */
export function refusedDialog(error: DbError): RefusedDialogText {
  const { kind, params } = fileRefusal(error);
  return {
    message: `settings.backup.${kind}`,
    help: `settings.backup.${kind}Help`,
    params,
    startOver: kind === 'otherCurrency',
  };
}

/** Why a backup export waits (DR6-200, DS-102): reading, a read awaiting 10a / 10b, or exporting. */
export const backupBlock = (
  reading: boolean,
  pendingRead: boolean,
  exporting: boolean,
): 'read' | 'backup' | undefined =>
  reading || pendingRead ? 'read' : exporting ? 'backup' : undefined;
