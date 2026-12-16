import { createTeam, getCurrency, listTeams, openDatabase, type Database } from '@p2c/db';
import { calendarDate, CURRENCY_CODES, formatDate, type CalendarDate } from '@p2c/domain';
import { describe, expect, it } from 'vitest';
import {
  buildDemoSnapshot,
  demoCurrencyOf,
  demoSnapshotName,
  fetchDemoSnapshot,
  setupAskedOf,
} from './demo-snapshot';

const DAY = calendarDate(2026, 9, 5);

const fakeSeed = (db: Database, anchorDate: CalendarDate, currency: string) =>
  createTeam(db, { name: `Seed ${formatDate(anchorDate)} ${currency}` });

const respond =
  (body: BodyInit, status = 200) =>
  () =>
    Promise.resolve(new Response(body, { status }));

describe('demo snapshot', () => {
  it('names the file after its anchor day, and its currency when not VND', () => {
    expect(demoSnapshotName(DAY, 'VND')).toBe('demo-2026-09-05.sqlite');
    expect(demoSnapshotName(DAY, 'USD')).toBe('demo-2026-09-05-USD.sqlite');
    expect(demoSnapshotName(DAY, 'EUR')).toBe('demo-2026-09-05-EUR.sqlite');
  });

  it('builds a database file with the seed of the day and the currency', async () => {
    const bytes = await buildDemoSnapshot(DAY, 'USD', fakeSeed);
    const db = await openDatabase({ bytes });
    expect(listTeams(db).map((team) => team.name)).toEqual(['Seed 05/09/2026 USD']);
  });

  it("builds it with the app's own seed, in the currency asked for", async () => {
    const db = await openDatabase({ bytes: await buildDemoSnapshot(DAY, 'EUR') });
    expect(getCurrency(db)).toBe('EUR');
  }, 30_000);

  it('fetches the file of the day and the currency by name', async () => {
    const bytes = await buildDemoSnapshot(DAY, 'USD', fakeSeed);
    const asked: string[] = [];
    const fetched = await fetchDemoSnapshot(DAY, 'USD', (url) => {
      asked.push(String(url));
      return Promise.resolve(new Response(new Uint8Array(bytes)));
    });
    expect(asked).toEqual(['demo-2026-09-05-USD.sqlite']);
    expect(fetched).toEqual(bytes);
  });

  it('gives nothing when the file is missing, is not a database or cannot be fetched', async () => {
    expect(await fetchDemoSnapshot(DAY, 'VND', respond('Not found', 404))).toBeUndefined();
    // A server with a page fallback answers a missing file with the page itself.
    expect(
      await fetchDemoSnapshot(DAY, 'VND', respond('<!doctype html><html></html>')),
    ).toBeUndefined();
    expect(
      await fetchDemoSnapshot(DAY, 'VND', () => Promise.reject(new TypeError('offline'))),
    ).toBeUndefined();
  });
});

describe('the currency web mode is asked to open (`?demo=`)', () => {
  it('is one of the seven codes given before the hash', () => {
    for (const code of CURRENCY_CODES) expect(demoCurrencyOf(`?demo=${code}`, false)).toBe(code);
    expect(demoCurrencyOf('?x=1&demo=EUR', false)).toBe('EUR');
  });

  it('is none without the option, or with a code it does not know', () => {
    expect(demoCurrencyOf('', false)).toBeUndefined();
    expect(demoCurrencyOf('?demo=', false)).toBeUndefined();
    expect(demoCurrencyOf('?demo=usd', false)).toBeUndefined();
    expect(demoCurrencyOf('?demo=JPY', false)).toBeUndefined();
    expect(demoCurrencyOf('?demo=USD,EUR', false)).toBeUndefined();
  });

  it('is never one in the exe', () => {
    expect(demoCurrencyOf('?demo=USD', true)).toBeUndefined();
  });
});

// ADR-0018 §7: web mode starts at the setup only when asked, for the e2e of its screens.
describe('setupAskedOf', () => {
  it('is asked by `?setup` in web mode, alone or with other options', () => {
    expect(setupAskedOf('?setup', false)).toBe(true);
    expect(setupAskedOf('?demo=USD&setup', false)).toBe(true);
  });

  it('is not asked without the option, nor ever in the exe, whose setup follows its file', () => {
    expect(setupAskedOf('', false)).toBe(false);
    expect(setupAskedOf('?demo=USD', false)).toBe(false);
    expect(setupAskedOf('?setup', true)).toBe(false);
  });
});
