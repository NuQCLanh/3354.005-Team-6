// Tests for the database (component C6): the tables themselves enforce the
// review rules, so a bug elsewhere still cannot store bad data.

const openDb = require('../../src/database/db');
const seed = require('../helpers/seed');

let db, ids;
const addReview = (email, stars, text, date = '2026-12-11') =>
  db.prepare('INSERT INTO review (dish_id, student_email, stars, text, date) VALUES (?, ?, ?, ?, ?)').run(ids.burger, email, stars, text, date);

beforeEach(() => {
  db = openDb(':memory:');
  ids = seed(db);
});

// Source: FR-10 (at most one review per student per dish per day)
test('T-D1 a second review by the same student for the same dish on the same day is rejected (FR-10)', () => {
  addReview('amy@utdallas.edu', 4, 'Good');
  expect(() => addReview('amy@utdallas.edu', 5, 'Again')).toThrow(/UNIQUE/);
  expect(() => addReview('amy@utdallas.edu', 5, 'Next day', '2026-12-12')).not.toThrow();
});

// Source: FR-05 (a rating is 1 to 5 stars)
test('T-D2 stars outside 1 to 5 are rejected (FR-05)', () => {
  expect(() => addReview('amy@utdallas.edu', 0, '')).toThrow(/CHECK/);
  expect(() => addReview('ben@utdallas.edu', 6, '')).toThrow(/CHECK/);
  expect(() => addReview('cam@utdallas.edu', 1, '')).not.toThrow();
  expect(() => addReview('dev@utdallas.edu', 5, '')).not.toThrow();
});

// Source: FR-10 (a review is at most 280 characters)
test('T-D3 review text of 281 characters is rejected; 280 is accepted (FR-10)', () => {
  expect(() => addReview('amy@utdallas.edu', 3, 'x'.repeat(281))).toThrow(/CHECK/);
  expect(() => addReview('amy@utdallas.edu', 3, 'x'.repeat(280))).not.toThrow();
});

// Source: FR-11 (at most one report per student per review)
test('T-D4 a second report of the same review by the same student is rejected (FR-11)', () => {
  const review = addReview('amy@utdallas.edu', 2, 'Cold').lastInsertRowid;
  const report = () => db.prepare("INSERT INTO review_report (review_id, student_email, reported_at) VALUES (?, 'ben@utdallas.edu', '2026-12-11T12:00:00Z')").run(review);
  report();
  expect(report).toThrow(/UNIQUE|PRIMARY/);
});

// Source: P2 domain model (section 5.1): a review belongs to an existing dish and student
test('T-D5 a review for a dish or student that does not exist is rejected (P2 5.1)', () => {
  expect(() => db.prepare("INSERT INTO review (dish_id, student_email, stars, text, date) VALUES (999, 'amy@utdallas.edu', 3, '', '2026-12-11')").run()).toThrow(/FOREIGN KEY/);
  expect(() => addReview('nobody@utdallas.edu', 3, '')).toThrow(/FOREIGN KEY/);
});
