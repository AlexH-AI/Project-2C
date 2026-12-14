import type { ExportOutcome, ExportStep } from './report-workbook';

/**
 * Why an export failed, after "… không xong" on "Lưu ý": the exe could not write into `exports\`,
 * else the file was not made (a build that failed, or web mode, which hands it to the browser).
 */
export const failReason = (step: ExportStep, hasFile: boolean): 'write' | 'build' =>
  step === 'write' && hasFile ? 'write' : 'build';

/**
 * The file an export wrote: the exe never writes over one, and adds `-2`, `-3` … to a name taken
 * (`claim_export_name` of storage.rs); web mode hands the name asked for to the browser.
 */
export const writtenName = (outcome: Extract<ExportOutcome, { kind: 'exported' }>): string =>
  outcome.path?.split(/[\\/]/).at(-1) ?? outcome.name;
