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

// Source: Part 3 sign-in page asks C5 whether the signed-in account may act
test('T-K4 the sign-in check answers 401 without a token and returns the email with one (Part 3, C5)', async () => {
  const none = await request(app).post('/api/auth/check');
  expect(none.status).toBe(401);
  const ok = await request(app).post('/api/auth/check').set('x-test-email', 'amy@utdallas.edu');
  expect(ok.status).toBe(200);
  expect(ok.body).toEqual(expect.objectContaining({ verified: true, email: 'amy@utdallas.edu' }));
});

test('T-K5 the sign-in page and its scripts are served (Part 3)', async () => {
  for (const file of ['/signin.html', '/signin.js', '/auth.js', '/firebase-config.js', '/password-policy.mjs', '/signin.css']) {
    const res = await request(app).get(file);
    expect(res.status).toBe(200);
  }
});
