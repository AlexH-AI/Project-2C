import { describe, expect, it } from 'vitest';
import { failReason, writtenName } from './report-export-view';

describe('failReason', () => {
  it('says the exe could not write into its folder only for a failed write of the exe', () => {
    expect(failReason('write', true)).toBe('write');
  });

  it('says the file was not made for a failed build, in the exe too', () => {
    expect(failReason('build', true)).toBe('build');
  });

  it('says the file was not made for a failed write of web mode, which has no folder', () => {
    expect(failReason('write', false)).toBe('build');
    expect(failReason('build', false)).toBe('build');
  });
});

describe('writtenName', () => {
  it('names the file the exe wrote, a "-n" added once the name was taken', () => {
    expect(
      writtenName({
        kind: 'exported',
        name: 'forecast_toan-bo_2026-09-15.xlsx',
        path: 'C:\\Project2C-data\\exports\\forecast_toan-bo_2026-09-15-2.xlsx',
      }),
    ).toBe('forecast_toan-bo_2026-09-15-2.xlsx');
  });

  it('reads a path of macOS as well', () => {
    expect(
      writtenName({
        kind: 'exported',
        name: 'bao-cao_2026-09_toan-bo_2026-09-15.xlsx',
        path: '/Users/an/Library/Application Support/com.heritas.lcrm/exports/bao-cao_2026-09_toan-bo_2026-09-15-3.xlsx',
      }),
    ).toBe('bao-cao_2026-09_toan-bo_2026-09-15-3.xlsx');
  });

  it('names the file asked for in web mode, where the browser downloads it', () => {
    expect(
      writtenName({ kind: 'exported', name: 'forecast_toan-bo_2026-09-15.xlsx', path: undefined }),
    ).toBe('forecast_toan-bo_2026-09-15.xlsx');
  });
});
