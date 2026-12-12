const express = require('express');
const request = require('supertest');
const openDb = require('../../src/database/db');
const seed = require('../helpers/seed');
const fakeTokenCheck = require('../helpers/fakeTokenCheck');
const reviewActions = require('../../src/review-moderation/reviewActions');
const ratingSummary = require('../../src/review-moderation/ratingSummary');

let db, app, ids;
beforeEach(() => {
  db = openDb(':memory:');
  ids = seed(db);
  app = express();
  app.use(express.json());
  app.use('/api', reviewActions(db, { tokenCheck: fakeTokenCheck }));
});

const email = (name) => `${name}@utdallas.edu`;
const post = (name, body, dish = ids.burger) =>
  request(app).post(`/api/dishes/${dish}/reviews`).set('x-test-email', email(name)).send(body);
const report = (name, reviewId) =>
  request(app).post(`/api/reviews/${reviewId}/report`).set('x-test-email', email(name));
const list = () => request(app).get(`/api/dishes/${ids.burger}/reviews`);
const count = () => db.prepare('SELECT COUNT(*) AS n FROM review').get().n;

test('T-R1 posted review returns 201 and is listed (FR-05)', async () => {
  const res = await post('amy', { stars: 4, text: 'Good' });
  expect(res.status).toBe(201);
  expect((await list()).body).toEqual([expect.objectContaining({ stars: 4, text: 'Good', author: 'amy' })]);
});

test('T-R2 not signed in returns 401 (FR-05)', async () => {
  const res = await request(app).post(`/api/dishes/${ids.burger}/reviews`).send({ stars: 4 });
  expect(res.status).toBe(401);
  expect(count()).toBe(0);
});

test.each([0, 6, 3.5, '5'])('T-R3 stars %p returns 400 (FR-05)', async (stars) => {
  expect((await post('amy', { stars })).status).toBe(400);
  expect(count()).toBe(0);
});

test('T-R4 280 characters is accepted, 281 is rejected (FR-10)', async () => {
  expect((await post('amy', { stars: 4, text: 'a'.repeat(280) })).status).toBe(201);
  expect((await post('ben', { stars: 4, text: 'a'.repeat(281) })).status).toBe(400);
});

test('T-R5 second review on the same day returns 409 (FR-10)', async () => {
  await post('amy', { stars: 4 });
  expect((await post('amy', { stars: 5 })).status).toBe(409);
  expect(count()).toBe(1);
});

test('T-R6 reviews on two different days are both stored (FR-10)', async () => {
  db.prepare('INSERT INTO review (dish_id, student_email, stars, text, date, hidden) VALUES (?, ?, 3, ?, ?, 0)')
    .run(ids.burger, email('amy'), '', '2000-01-01');
  expect((await post('amy', { stars: 5 })).status).toBe(201);
  expect(count()).toBe(2);
});

test('T-R7 ratings 4 and 5 average 4.5 with count 2 (FR-07)', async () => {
  await post('amy', { stars: 4 });
  await post('ben', { stars: 5 });
  expect(ratingSummary(db, ids.burger)).toEqual({ avgStars: 4.5, ratingCount: 2 });
});

test('T-R8 no reviews gives null average and count 0 (FR-07)', () => {
  expect(ratingSummary(db, ids.burger)).toEqual({ avgStars: null, ratingCount: 0 });
});

test('T-R9 second report by the same student returns 409 (FR-11)', async () => {
  const { id } = (await post('amy', { stars: 1 })).body;
  expect((await report('ben', id)).status).toBe(201);
  expect((await report('ben', id)).status).toBe(409);
});

test('T-R10 review is hidden only after 3 different reports (FR-09)', async () => {
  const { id } = (await post('amy', { stars: 1 })).body;
  await report('ben', id);
  expect((await report('cam', id)).body).toEqual({ reportCount: 2, hidden: false });
  expect((await list()).body).toHaveLength(1);
  expect((await report('dev', id)).body).toEqual({ reportCount: 3, hidden: true });
  expect((await list()).body).toEqual([]);
  expect(ratingSummary(db, ids.burger)).toEqual({ avgStars: null, ratingCount: 0 });
});

test('T-R11 review for a missing dish returns 404 (FR-05)', async () => {
  expect((await post('amy', { stars: 4 }, 999999)).status).toBe(404);
});
