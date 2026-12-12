// Settings for the menu import job (component C3, ADR-02).
// The address and request format are the ones spike S-01 used (spikes/S-01/MenuImportSpike.java).

// FR-02: import at least every 6 hours. Runs at minute 0 of hours 0, 6, 12 and 18 (Dallas time).
const IMPORT_SCHEDULE = '0 */6 * * *';

// Dine On Campus data service. Public, no key needed.
const DOC_API = 'https://api.dineoncampus.com/v1';

// Dining halls to import: the name students see, and the Dine On Campus location id
// (the id spike S-01 imported from).
const HALLS = [{ name: 'Dining Hall West', locationId: '68372a19e45d430616737150' }];

// Give up on one request after this long, and wait this long between requests
// so we do not load their server (the spike waited 500 ms too).
const REQUEST_TIMEOUT_MS = 15000;
const DELAY_MS = 500;

module.exports = { IMPORT_SCHEDULE, DOC_API, HALLS, REQUEST_TIMEOUT_MS, DELAY_MS };
