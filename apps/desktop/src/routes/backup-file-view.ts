import { DbError, MAX_BACKUP_BYTES } from '@p2c/db';
import type { CurrencyCode } from '@p2c/domain';
import type { MessageKey, MessageParams } from '../i18n';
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
  file.size > MAX_BACKUP_BYTES
    ? new DbError('BACKUP_TOO_LARGE', { limitMb: MAX_BACKUP_BYTES / 1024 / 1024 })
    : undefined;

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
