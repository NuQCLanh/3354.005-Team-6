// Tests for the app skeleton: it starts, serves the pages, and answers API errors in one format.

const request = require('supertest');
const openDb = require('../../src/database/db');
const createApp = require('../../src/app');
const fakeTokenCheck = require('../helpers/fakeTokenCheck');

let app;
beforeEach(() => {
  app = createApp(openDb(':memory:'), { tokenCheck: fakeTokenCheck });
});

// Source: CON-03 (students use the app in a web browser) and P2 6.4 (C1 Web Client is served to the student device)
test('T-K1 the home page is served (CON-03, P2 6.4)', async () => {
  const res = await request(app).get('/');
  expect(res.status).toBe(200);
  expect(res.text).toMatch(/CometEats/);
});

// Source: team API rules (build guide E.4): errors are JSON { error }
test('T-K2 an unknown API address answers 404 with a JSON error (build guide E.4)', async () => {
  const res = await request(app).get('/api/nothing-here');
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ error: 'Not found' });
});

// Source: team API rules (build guide E.4): bad input is 400 with a JSON error
test('T-K3 a request body that is not valid JSON answers 400 with a JSON error (build guide E.4)', async () => {
  const res = await request(app).post('/api/dishes/1/reviews').set('Content-Type', 'application/json').send('{not json');
  expect(res.status).toBe(400);
  expect(res.body).toEqual({ error: 'Bad request' });
});
