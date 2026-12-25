import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setDataCurrency } from '../i18n/language';
import { createBackgroundJobs, type BackgroundJobs } from '../shell/background-jobs';
import { languageCards, noticeOf, runningWork } from './settings-language-view';

const nameOf = (id: string | undefined) => (id === 'c1' ? 'Đặng Thị Lan' : '');

afterEach(() => setDataCurrency('VND', 'vi'));

// Mockup ngon-ngu-tien-te.html `#settings`: the two cards on VND and on USD data.
describe('languageCards', () => {
  it('offers both languages on VND data, the one in use marked', () => {
    setDataCurrency('VND', 'vi');
    expect(languageCards('vi', 'VND')).toEqual([
      {
        language: 'vi',
        name: 'Tiếng Việt',
        inUse: true,
        off: false,
        text: 'Giao diện tiếng Việt. Chỉ dùng được khi tiền tệ của dữ liệu là VNĐ.',
      },
      {
        language: 'en',
        name: 'English',
        inUse: false,
        off: false,
        text: 'English interface. Works with every currency.',
      },
    ]);
  });

  it('keeps Vietnamese in place but off on data in another currency, and says why', () => {
    setDataCurrency('USD', 'vi');
    expect(languageCards('en', 'USD')).toMatchObject([
      {
        name: 'Tiếng Việt',
        inUse: false,
        off: true,
        text: 'Vietnamese is available only with VNĐ. This data uses USD.',
      },
      { name: 'English', inUse: true, off: false },
    ]);
  });
});

describe('runningWork', () => {
  let jobs: BackgroundJobs;
  beforeEach(() => {
    vi.useFakeTimers();
    jobs = createBackgroundJobs(() => new Date(2026, 8, 15, 9, 30));
  });
  afterEach(() => vi.useRealTimers());

  it('is empty with nothing running, a job done or failed not counted', () => {
    expect(runningWork(jobs.list(), [], nameOf)).toEqual([]);
    jobs.start('export', 'export').done('bao-cao_2026-09.xlsx');
    jobs.start('backup', 'backup').fail(() => undefined);
    expect(runningWork(jobs.list(), [], nameOf)).toEqual([]);
  });

  it('names an export, a backup and an analysis in the words of "Lưu ý"', () => {
    jobs.start('export', 'export');
    expect(runningWork(jobs.list(), [], nameOf)).toEqual(['Đang xuất Excel Báo cáo']);
    jobs.start('backup', 'backup');
    jobs.start('ai:c1', 'ai', 'c1');
    // The analysis is a job of the AI too: said once.
    const ai = [{ key: 'analysis:c1', cancelled: false }];
    expect(runningWork(jobs.list(), ai, nameOf)).toEqual([
      'Đang phân tích AI Đặng Thị Lan',
      'Đang sao lưu',
      'Đang xuất Excel Báo cáo',
    ]);
  });

  it('names the AI requests "Lưu ý" does not show: an extraction, a check, one being cancelled', () => {
    const one = (key: string, cancelled = false) => runningWork([], [{ key, cancelled }], nameOf);
    expect(one('extraction:n1')).toEqual(['Đang trích xuất dữ kiện bằng AI']);
    expect(one('check:connection')).toEqual(['Đang kiểm tra kết nối AI']);
    expect(one('analysis:c1', true)).toEqual(['Đang hủy yêu cầu AI']);
    expect(one('extraction:n1', true)).toEqual(['Đang hủy yêu cầu AI']);
  });
});

// What the block says, and until when: gone once nothing it says holds any more.
describe('noticeOf', () => {
  it('says nothing before a refusal', () => {
    expect(noticeOf(undefined, ['Đang sao lưu'], true)).toBeNull();
  });

  it('names the work that runs, and goes once none does', () => {
    expect(noticeOf('working', ['Đang sao lưu', 'Đang xuất Excel Báo cáo'], false)).toBe(
      'Đang sao lưu · Đang xuất Excel Báo cáo. Tải lại giao diện lúc này sẽ bỏ dở, nên app chưa đổi. Bấm lại thẻ khi việc xong.',
    );
    expect(noticeOf('working', [], false)).toBeNull();
  });

  it('says the changes not saved in the words of the mockup, and goes once they are', () => {
    expect(noticeOf('unsaved', [], true)).toBe(
      'Còn thay đổi chưa ghi được vào file dữ liệu, nên app chưa tải lại giao diện. Thử lại khi chân thanh bên báo "Đã lưu".',
    );
    expect(noticeOf('unsaved', [], false)).toBeNull();
  });

  it('says the machine did not keep the choice', () => {
    expect(noticeOf('notStored', [], false)).toBe(
      'Máy không cho app lưu lựa chọn ngôn ngữ, nên giao diện giữ như cũ.',
    );
  });
});
