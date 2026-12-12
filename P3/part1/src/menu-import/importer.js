// Menu import job (component C3, ADR-02).
// Copies menus from Dine On Campus into our database on a schedule, so students
// always read our copy and never wait on Dine On Campus (FR-02, FR-03).
//
// Two steps per hall and day, as in spike S-01:
//   1. GET /location/<id>/periods?platform=0&date=Y-M-D              -> the day's meal periods
//   2. GET /location/<id>/periods/<periodId>?platform=0&date=Y-M-D   -> one period's menu

const cron = require('node-cron');
const config = require('./config');
const { parseMenu } = require('./parse');
const { replaceMenu } = require('../menu-service/menuUpdate');
const today = require('../util/today');

// Dine On Campus wants dates without leading zeros: 2026-12-1, not 2026-12-01.
function docDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${y}-${m}-${d}`;
}

function periodsUrl(locationId, isoDate, api = config.DOC_API) {
  return `${api}/location/${encodeURIComponent(locationId)}/periods?platform=0&date=${docDate(isoDate)}`;
}

function periodUrl(locationId, periodId, isoDate, api = config.DOC_API) {
  return `${api}/location/${encodeURIComponent(locationId)}/periods/${encodeURIComponent(periodId)}?platform=0&date=${docDate(isoDate)}`;
}

async function fetchJson(url, timeoutMs = config.REQUEST_TIMEOUT_MS) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const short = (e) => String((e && e.message) || e).slice(0, 200);

// Imports one meal period. Never throws; returns what happened:
//   ok    - dishes found; the stored menu for that meal is replaced
//   empty - the source answered but listed no dishes; the stored menu is kept (FR-03)
//   error - the source could not be reached or answered badly; the stored menu is kept (FR-03)
async function importOne(db, target, url, { fetcher = fetchJson, now = () => new Date() } = {}) {
  try {
    const dishes = parseMenu(await fetcher(url));
    if (dishes.length === 0) return { ...target, status: 'empty', dishes: 0, error: null };
    replaceMenu(db, target, dishes, now().toISOString());
    return { ...target, status: 'ok', dishes: dishes.length, error: null };
  } catch (e) {
    return { ...target, status: 'error', dishes: 0, error: short(e) };
  }
}

// Imports every meal period Dine On Campus lists for one hall and day.
async function importDay(db, { name, locationId }, isoDate, options = {}) {
  const { fetcher = fetchJson, now = () => new Date(), delayMs = config.DELAY_MS, api = config.DOC_API } = options;
  const base = { hall: name, locationId, date: isoDate };

  let periods;
  try {
    const resp = await fetcher(periodsUrl(locationId, isoDate, api));
    periods = Array.isArray(resp && resp.periods) ? resp.periods : [];
  } catch (e) {
    return [{ ...base, mealPeriod: null, status: 'error', dishes: 0, error: short(e) }];
  }

  const results = [];
  for (const p of periods) {
    if (!p || p.id == null) continue;
    const mealPeriod = String(p.name || p.id).trim().toLowerCase();
    if (delayMs) await sleep(delayMs);
    results.push(await importOne(db, { ...base, mealPeriod }, periodUrl(locationId, p.id, isoDate, api), { fetcher, now }));
  }
  if (results.length === 0) results.push({ ...base, mealPeriod: null, status: 'empty', dishes: 0, error: 'no meal periods listed' });
  return results;
}

// Imports every configured hall for one date.
async function importAll(db, isoDate, options = {}) {
  const halls = options.halls || config.HALLS;
  const results = [];
  for (const hall of halls) results.push(...(await importDay(db, hall, isoDate, options)));
  return results;
}

// Runs one import now, then every 6 hours (FR-02). Returns the scheduled task.
function startImportSchedule(db, options = {}) {
  const run = () =>
    importAll(db, today(), options)
      .then((r) => console.log(`[import] ${r.filter((x) => x.status === 'ok').length}/${r.length} meal periods imported`))
      .catch((e) => console.error('[import] failed:', e));
  run();
  return cron.schedule(config.IMPORT_SCHEDULE, run, { timezone: 'America/Chicago' });
}

module.exports = { importOne, importDay, importAll, startImportSchedule, periodsUrl, periodUrl, docDate };
