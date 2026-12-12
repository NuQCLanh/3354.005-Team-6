// "Today" decides when a student may review a dish again (FR-10), so it must be the Dallas date.
const today = require('../../src/util/today');

// Source: FR-10 (one review per student per dish per day; the day is UTD's day, Dallas time)
test('T-K4 today is the Dallas date, not the UTC date (FR-10)', () => {
  expect(today(new Date('2026-12-12T03:00:00Z'))).toBe('2026-12-11'); // 9 PM Dec 11 in Dallas
  expect(today(new Date('2026-12-12T06:00:00Z'))).toBe('2026-12-12'); // midnight in Dallas
});
