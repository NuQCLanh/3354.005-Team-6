// Tests for the menu import job (component C3) and MenuUpdate.
// Every expected result names its source: a requirement, ADR-02, or spike S-01 (P2 section 8).

const cron = require('node-cron');
const openDb = require('../../src/database/db');
const menuFixture = require('./fixtures/lunch.json');
const periodsFixture = require('./fixtures/periods.json');
const { parseMenu } = require('../../src/menu-import/parse');
const { importOne, importDay, importAll, periodsUrl, periodUrl } = require('../../src/menu-import/importer');
const { lastImported } = require('../../src/menu-service/menuUpdate');
const { IMPORT_SCHEDULE } = require('../../src/menu-import/config');
const { TARGET, HALL, URL, fakeClock, menuDishes } = require('./helpers');

const okFetcher = async () => menuFixture;
const failFetcher = async () => {
  throw new Error('HTTP 503');
};
const emptyFetcher = async () => ({ status: 'success', menu: { periods: { categories: [] } } });
// Answers the periods request with the periods fixture and every menu request with the menu fixture.
const dayFetcher = async (url) => (/\/periods\?/.test(url) ? periodsFixture : menuFixture);

const ALL_FOUR = ['Global: Chicken Tikka', 'Global: Steamed Rice', 'Grill: Cheeseburger', 'Grill: Veggie Burger'];

let db;
beforeEach(() => {
  db = openDb(':memory:');
});
afterEach(() => jest.restoreAllMocks());

describe('parseMenu', () => {
  // Source: FR-02 (import each dish with its station) and the fixture's own contents
  test('T-I1 extracts every dish with its station (FR-02)', () => {
    expect(parseMenu(menuFixture).map((d) => `${d.station}: ${d.name}`)).toEqual([
      'Grill: Cheeseburger',
      'Grill: Veggie Burger',
      'Global: Chicken Tikka',
      'Global: Steamed Rice',
    ]);
  });

  // Source: FR-04 and CON-02 (tags are shown as Dine On Campus sends them; none means none)
  test('T-I2 tags are copied unchanged; no filters gives an empty list (FR-04, CON-02)', () => {
    const tags = Object.fromEntries(parseMenu(menuFixture).map((d) => [d.name, d.tags]));
    expect(tags['Veggie Burger']).toEqual(['Vegan']);
    expect(tags['Chicken Tikka']).toEqual(['Halal']);
    expect(tags['Cheeseburger']).toEqual([]); // empty filters list
    expect(tags['Steamed Rice']).toEqual([]); // no filters field at all
  });

  // Source: FR-12 (show nutrition facts from Dine On Campus, or a notice when there are none)
  test('T-I3 nutrition is read from the source; missing or empty gives null (FR-12)', () => {
    const n = Object.fromEntries(parseMenu(menuFixture).map((d) => [d.name, d.nutrition]));
    expect(n['Cheeseburger']).toEqual([
      { name: 'Calories', value: '550', unit: 'kcal' },
      { name: 'Protein (g)', value: '30', unit: 'g' },
    ]);
    expect(n['Veggie Burger']).toBeNull(); // empty nutrients list
    expect(n['Steamed Rice']).toBeNull(); // no nutrients field
  });
});

describe('importOne and MenuUpdate', () => {
  // Source: FR-02 (menus are imported into our database)
  test('T-I4 a successful import stores the menu in the P2 tables (FR-02)', async () => {
    const r = await importOne(db, TARGET, URL, { fetcher: okFetcher, now: fakeClock() });
    expect(r).toMatchObject({ status: 'ok', dishes: 4 });
    expect(menuDishes(db)).toEqual(ALL_FOUR);
    expect(db.prepare("SELECT name FROM dietary_tag ORDER BY name").all().map((t) => t.name)).toEqual(['Halal', 'Vegan']);
    const burger = db.prepare("SELECT nutrition FROM dish WHERE name = 'Cheeseburger'").get();
    expect(JSON.parse(burger.nutrition)[0]).toEqual({ name: 'Calories', value: '550', unit: 'kcal' });
  });

  // Source: FR-03 and ADR-02 (when the source is down, keep showing the last imported menu and its time)
  test('T-I5 when Dine On Campus fails, the stored menu and its last-updated time are kept (FR-03, ADR-02)', async () => {
    const clock = fakeClock();
    await importOne(db, TARGET, URL, { fetcher: okFetcher, now: clock });
    const before = lastImported(db, TARGET);

    const r = await importOne(db, TARGET, URL, { fetcher: failFetcher, now: clock });
    expect(r).toMatchObject({ status: 'error', error: 'HTTP 503' });
    expect(menuDishes(db)).toEqual(ALL_FOUR);
    expect(lastImported(db, TARGET)).toBe(before);
  });

  // Source: FR-03 (an answer with no dishes must not wipe the stored menu)
  test('T-I6 an answer with no dishes does not replace the stored menu (FR-03)', async () => {
    const clock = fakeClock();
    await importOne(db, TARGET, URL, { fetcher: okFetcher, now: clock });
    const r = await importOne(db, TARGET, URL, { fetcher: emptyFetcher, now: clock });
    expect(r.status).toBe('empty');
    expect(menuDishes(db)).toEqual(ALL_FOUR);
  });

  // Source: FR-03 ("last updated" is the time of the most recent successful import)
  test('T-I7 last updated is set to the time of the successful import (FR-03)', async () => {
    expect(lastImported(db, TARGET)).toBeNull();
    await importOne(db, TARGET, URL, { fetcher: okFetcher, now: fakeClock('2026-12-11T06:00:00.000Z') });
    expect(lastImported(db, TARGET)).toBe('2026-12-11T06:00:00.000Z');
  });

  // Source: ADR-02 (each import replaces that meal's menu) and FR-07 (a dish's ratings build up over time,
  // so a dish must keep the same id across imports)
  test('T-I8 importing again leaves one copy of each dish, with the same ids (ADR-02, FR-07)', async () => {
    const clock = fakeClock();
    await importOne(db, TARGET, URL, { fetcher: okFetcher, now: clock });
    const ids = db.prepare('SELECT id, name FROM dish ORDER BY id').all();
    await importOne(db, TARGET, URL, { fetcher: okFetcher, now: clock });
    await importOne(db, { ...TARGET, date: '2026-12-12' }, URL, { fetcher: okFetcher, now: clock });
    expect(db.prepare('SELECT id, name FROM dish ORDER BY id').all()).toEqual(ids);
    const perDay = db.prepare('SELECT m.date, COUNT(*) AS n FROM menu m JOIN menu_dish md ON md.menu_id = m.id GROUP BY m.date ORDER BY m.date').all();
    expect(perDay).toEqual([{ date: '2026-12-11', n: 4 }, { date: '2026-12-12', n: 4 }]); // two days, four dishes each
  });

  // Source: ADR-02 (the menu shows what the source lists now) and FR-07 (reviews of a dish are kept)
  test('T-I9 a dish dropped from the source leaves the menu, but the dish and its reviews stay (ADR-02, FR-07)', async () => {
    const clock = fakeClock();
    await importOne(db, TARGET, URL, { fetcher: okFetcher, now: clock });
    const rice = db.prepare("SELECT id FROM dish WHERE name = 'Steamed Rice'").get().id;
    db.prepare("INSERT INTO student (email, email_verified) VALUES ('amy@utdallas.edu', 1)").run();
    db.prepare("INSERT INTO review (dish_id, student_email, stars, text, date) VALUES (?, 'amy@utdallas.edu', 4, 'ok', '2026-12-11')").run(rice);

    const withoutRice = JSON.parse(JSON.stringify(menuFixture));
    withoutRice.menu.periods.categories[1].items.pop();
    await importOne(db, TARGET, URL, { fetcher: async () => withoutRice, now: clock });

    expect(menuDishes(db)).not.toContain('Global: Steamed Rice');
    expect(db.prepare('SELECT COUNT(*) AS n FROM review WHERE dish_id = ?').get(rice).n).toBe(1);
  });
});

describe('importDay and importAll (two-step import, as in spike S-01)', () => {
  // Source: FR-02 (every meal period the source lists for the day is imported)
  test('T-I10 imports each meal period listed for the day, under its own meal name (FR-02)', async () => {
    const r = await importDay(db, HALL, '2026-12-11', { fetcher: dayFetcher, now: fakeClock(), delayMs: 0 });
    expect(r.map((x) => [x.mealPeriod, x.status])).toEqual([['lunch', 'ok'], ['dinner', 'ok']]);
    expect(menuDishes(db, 'dinner')).toEqual(ALL_FOUR);
  });

  // Source: FR-03 (if the day's periods cannot be fetched, nothing stored is lost)
  test('T-I11 a failed periods request reports an error and stored menus are kept (FR-03)', async () => {
    await importDay(db, HALL, '2026-12-11', { fetcher: dayFetcher, now: fakeClock(), delayMs: 0 });
    const r = await importDay(db, HALL, '2026-12-11', { fetcher: failFetcher, now: fakeClock(), delayMs: 0 });
    expect(r[0].status).toBe('error');
    expect(menuDishes(db, 'lunch')).toEqual(ALL_FOUR);
    expect(menuDishes(db, 'dinner')).toEqual(ALL_FOUR);
  });

  // Source: FR-03 (a day with no meal periods, e.g. a closed hall, wipes nothing)
  test('T-I12 a day with no meal periods reports empty and stores nothing (FR-03)', async () => {
    const r = await importDay(db, HALL, '2026-12-11', { fetcher: async () => ({ periods: [] }), now: fakeClock(), delayMs: 0 });
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('empty');
    expect(db.prepare('SELECT COUNT(*) AS n FROM menu').get().n).toBe(0);
  });

  // Source: FR-03 and ADR-02 (an HTTP error answer from Dine On Campus keeps the stored menu)
  test('T-I13 an HTTP 500 from the source reports an error and the menu is kept (FR-03, ADR-02)', async () => {
    const clock = fakeClock();
    await importOne(db, TARGET, URL, { fetcher: okFetcher, now: clock });
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 500 });

    const r = await importOne(db, TARGET, URL, { now: clock }); // real fetchJson
    expect(r).toMatchObject({ status: 'error', error: 'HTTP 500' });
    expect(menuDishes(db)).toEqual(ALL_FOUR);
  });

  // Source: FR-02 (menus for every dining hall we list are imported)
  test('T-I14 importAll imports every configured hall (FR-02)', async () => {
    const halls = [HALL, { name: 'Second Hall', locationId: 'loc2' }];
    const r = await importAll(db, '2026-12-11', { halls, fetcher: dayFetcher, now: fakeClock(), delayMs: 0 });
    expect(new Set(r.map((x) => x.hall))).toEqual(new Set(['Dining Hall West', 'Second Hall']));
    expect(db.prepare('SELECT COUNT(*) AS n FROM dining_hall').get().n).toBe(2);
  });
});

describe('schedule and request addresses', () => {
  // Source: FR-02 ("at least every 6 hours")
  test('T-I15 the schedule is a valid cron expression that runs every 6 hours (FR-02)', () => {
    expect(cron.validate(IMPORT_SCHEDULE)).toBe(true);
    expect(IMPORT_SCHEDULE).toBe('0 */6 * * *');
  });

  // Source: spike S-01 request log (P2 section 8): date without leading zeros, platform=0
  test('T-I16 the addresses match the format spike S-01 used successfully (S-01)', () => {
    const api = 'https://api.dineoncampus.com/v1';
    expect(periodsUrl('68372a19e45d430616737150', '2026-11-07', api)).toBe(
      'https://api.dineoncampus.com/v1/location/68372a19e45d430616737150/periods?platform=0&date=2026-11-7'
    );
    expect(periodUrl('68372a19e45d430616737150', '1', '2026-11-07', api)).toBe(
      'https://api.dineoncampus.com/v1/location/68372a19e45d430616737150/periods/1?platform=0&date=2026-11-7'
    );
  });
});
