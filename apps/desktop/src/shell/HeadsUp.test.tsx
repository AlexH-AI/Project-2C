import {
  createCustomer,
  createPerson,
  createTeam,
  recordMeetingOutcome,
  scheduleAppointment,
  type Database,
} from '@p2c/db';
import { calendarDate, type CalendarDate } from '@p2c/domain';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openAppData, type AppData } from '../data/app-data';
import { AppDataContext } from '../data/AppDataContext';
import type { Tables } from '../data/tables';
import { createBackgroundJobs, JobsContext } from './background-jobs';
import { HeadsUp } from './HeadsUp';
import { ToastProvider } from './Toasts';

/** Whether the panel of today is drawn: no press opens it in a static render. */
const panel = vi.hoisted(() => ({ drawn: false }));

vi.mock('@p2c/ui', async (actual) => {
  const ui = await actual<typeof import('@p2c/ui')>();
  return { ...ui, useLayer: () => ({ ...ui.useLayer(), drawn: panel.drawn }) };
});

// A static render asks every store for a snapshot of the server: here, the one of the browser.
vi.mock('react', async (actual) => {
  const react = await actual<typeof import('react')>();
  const useSyncExternalStore: typeof react.useSyncExternalStore = (subscribe, now, server = now) =>
    react.useSyncExternalStore(subscribe, now, server);
  return { ...react, useSyncExternalStore };
});

const TODAY = calendarDate(2026, 11, 10);
const NOW = new Date(2026, 10, 10, 13, 35);

/** Met at 09:00, passed at 10:30, next at 14:00, one tomorrow: with no outcome but the first. */
function book(db: Database) {
  const team = createTeam(db, { name: 'Sao Mai' });
  const rm = createPerson(db, { name: 'Tùng', role: 'RM', teamId: team.id });
  const at = (name: string, date: CalendarDate, time: string) => {
    const customer = createCustomer(db, { name, rmId: rm.id, stage: 'N3', date: TODAY });
    const base = { customerId: customer.id, rmId: rm.id, triggerType: 'OTHER' } as const;
    return scheduleAppointment(db, { ...base, date, time }).id;
  };
  recordMeetingOutcome(db, at('Lan', TODAY, '09:00'), {
    status: 'MET',
    stageAfter: 'N3',
    nextStep: 'Gọi lại',
  });
  at('Minh', TODAY, '10:30');
  at('Hoa', TODAY, '14:00');
  at('Kiên', calendarDate(2026, 11, 11), '09:00');
}

/** What "Lưu ý" says, on data whose whole table of appointments must not be read. */
function said(app: AppData): string {
  const tables = Object.create(app.tables(), {
    appointments: {
      get: () => {
        throw new Error('the whole table of appointments was read');
      },
    },
  }) as Tables;
  return renderToStaticMarkup(
    <AppDataContext value={{ ...app, tables: () => tables }}>
      <JobsContext value={createBackgroundJobs(() => NOW)}>
        <ToastProvider>
          <HeadsUp scope={{ kind: 'all' }} label="Toàn bộ" />
        </ToastProvider>
      </JobsContext>
    </AppDataContext>,
  )
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ');
}

describe('HeadsUp reads only the appointments it needs (T-695)', () => {
  const open = () =>
    openAppData({
      today: () => TODAY,
      clock: () => NOW,
      seed: book,
    });
  // The clocks of the app listen to the window as they are made; no effect runs in a static render.
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', new EventTarget());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    panel.drawn = false;
  });

  it('names the next appointment on the pill, the whole table never read', async () => {
    expect(said(await open())).toContain('14:00 Hoa · còn 25 phút');
  });

  it('draws the panel of today and "Cần làm", the whole table never read', async () => {
    panel.drawn = true;
    const text = said(await open());
    expect(text).toMatch(/09:00 Lan .* 10:30 Minh .* 14:00 Hoa /);
    expect(text).not.toContain('Kiên');
    expect(text).toContain('1 buổi chưa ghi kết quả');
    expect(text).toContain('3 lịch tuần này thiếu case size');
  });
});
