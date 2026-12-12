'use strict';

jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => []),
  initializeApp: jest.fn((config, name) => ({ name, options: config })),
}));
jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));

const express = require('express');
const request = require('supertest');
const Database = require('better-sqlite3');
const { getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const makeTokenCheck = require('../../src/auth-gateway/tokenCheck');

const originalEnv = { ...process.env };
let db, verify;
beforeEach(() => {
  process.env.ALLOW_TEST_TOKENS = 'false';
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  delete process.env.FIREBASE_PROJECT_ID;
  process.env.NODE_ENV = 'test';
  jest.clearAllMocks();
  getApps.mockReturnValue([]);
  db = new Database(':memory:');
  db.exec('CREATE TABLE student (email TEXT PRIMARY KEY, email_verified INTEGER)');
  verify = jest.fn().mockResolvedValue({ email: 'amy@utdallas.edu', email_verified: true });
  getAuth.mockReturnValue({ verifyIdToken: verify });
});
afterEach(() => {
  jest.useRealTimers();
  db.close();
  for (const key of ['ALLOW_TEST_TOKENS', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIREBASE_PROJECT_ID', 'NODE_ENV']) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

function appFor(options = { verifyIdToken: verify }) {
  const app = express();
  app.use(express.json());
  app.post('/protected', makeTokenCheck(db, options), (req, res) => res.json(req.student));
  app.use((error, req, res, next) => res.status(500).json({ error: 'Internal server error' }));
  return app;
}
function students() { return db.prepare('SELECT * FROM student ORDER BY email').all(); }
async function rejected(header, status, app = appFor()) {
  let req = request(app).post('/protected');
  if (header !== undefined) req = req.set('Authorization', header);
  const response = await req.send({});
  expect(response.status).toBe(status);
  expect(response.body.error).toEqual(expect.any(String));
  expect(students()).toEqual([]);
}

test('T-A1 no Authorization header is rejected (FR-08, ADR-03)', async () => {
  await rejected(undefined, 401);
  expect(verify).not.toHaveBeenCalled();
});
test('T-A2 header without Bearer is rejected (ADR-03)', async () => {
  await rejected('Basic abc', 401);
  expect(verify).not.toHaveBeenCalled();
});
test('T-A3 failed token verification is rejected (ADR-03)', async () => {
  verify.mockRejectedValue(new Error('bad signature'));
  await rejected('Bearer invalid', 401);
  expect(verify).toHaveBeenCalledWith('invalid');
});
test('T-A4 verified email from any domain is accepted (FR-08 as revised in report 3.3)', async () => {
  verify.mockResolvedValue({ email: 'X@Gmail.com', email_verified: true });
  const response = await request(appFor()).post('/protected').set('Authorization', 'Bearer external').send({});
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ email: 'x@gmail.com' });
  expect(students()).toEqual([{ email: 'x@gmail.com', email_verified: 1 }]);
});
test('T-A4b unverified non-UTD email is still rejected (CON-01)', async () => {
  verify.mockResolvedValue({ email: 'x@gmail.com', email_verified: false });
  await rejected('Bearer external-unverified', 403);
});
test('T-A5 unverified UTD email is rejected (FR-08, CON-01)', async () => {
  verify.mockResolvedValue({ email: 'amy@utdallas.edu', email_verified: false });
  await rejected('Bearer unverified', 403);
});
test('T-A6 verified UTD identity reaches route and persists (FR-08)', async () => {
  const response = await request(appFor()).post('/protected').set('Authorization', 'Bearer valid').send({});
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ email: 'amy@utdallas.edu' });
  expect(students()).toEqual([{ email: 'amy@utdallas.edu', email_verified: 1 }]);
});
test('T-A7 test tokens are rejected with test mode off (QAS-03)', async () => {
  await rejected('Bearer test:amy@utdallas.edu', 401);
  expect(verify).not.toHaveBeenCalled();
});
test.each(['Bearer', 'Bearer a b', 'Bearer a,b'])('T-A8 malformed header %s is rejected (ADR-03)', async (header) => {
  await rejected(header, 401);
  expect(verify).not.toHaveBeenCalled();
});
test.each(['x@evil.com@utdallas.edu', '@utdallas.edu', ' x@utdallas.edu', 'x@localhost', 'x@exaïmple.com',
  `${'a'.repeat(250)}@b.co`, '', 42, null])(
  'T-A9 malformed email claim %s is rejected (FR-08)', async (email) => {
    verify.mockResolvedValue({ email, email_verified: true });
    await rejected('Bearer invalid-email', 403);
  });
test.each(['true', 1, undefined])('T-A10 verification claim %s must not be truthy-only (CON-01, ADR-03)', async (value) => {
  verify.mockResolvedValue({ email: 'amy@utdallas.edu', email_verified: value });
  await rejected('Bearer claim', 403);
});
test('T-A11 uppercase identity is normalized and body cannot impersonate another student (FR-08, ADR-03)', async () => {
  verify.mockResolvedValue({ email: 'Amy@UTDALLAS.EDU', email_verified: true });
  const response = await request(appFor()).post('/protected').set('Authorization', 'Bearer valid')
    .send({ email: 'ben@utdallas.edu', student: { email: 'ben@utdallas.edu' } });
  expect(response.body).toEqual({ email: 'amy@utdallas.edu' });
  expect(students()).toEqual([{ email: 'amy@utdallas.edu', email_verified: 1 }]);
});
test('T-A12 repeated authentication upgrades a stale student record without duplicates (FR-08)', async () => {
  db.prepare('INSERT INTO student VALUES (?, 0)').run('amy@utdallas.edu');
  const app = appFor();
  for (let i = 0; i < 2; i++) {
    const response = await request(app).post('/protected').set('Authorization', 'Bearer valid').send({});
    expect(response.status).toBe(200);
  }
  expect(students()).toEqual([{ email: 'amy@utdallas.edu', email_verified: 1 }]);
});
test('T-A13 development token mode requires explicit opt-in (guide Part 3)', async () => {
  process.env.ALLOW_TEST_TOKENS = 'true';
  const response = await request(appFor({})).post('/protected').set('Authorization', 'Bearer test:amy@utdallas.edu').send({});
  expect(response.status).toBe(200);
  expect(response.body).toEqual({ email: 'amy@utdallas.edu' });
  expect(verify).not.toHaveBeenCalled();
});
test('T-A14 development tokens still require a well-formed email (FR-08)', async () => {
  process.env.ALLOW_TEST_TOKENS = 'true';
  await rejected('Bearer test:not-an-email', 403, appFor({}));
});
test('T-A15 production refuses test-token mode (QAS-03; additional safeguard)', () => {
  process.env.NODE_ENV = 'production';
  process.env.ALLOW_TEST_TOKENS = 'true';
  expect(() => appFor()).toThrow('ALLOW_TEST_TOKENS must be false');
});
test('T-A16 missing Firebase project fails configuration rather than enabling access (ADR-03)', () => {
  expect(() => appFor({})).toThrow('FIREBASE_PROJECT_ID');
});
test('T-A17 database failure does not authorize downstream route (ADR-03)', async () => {
  const app = appFor();
  db.exec('DROP TABLE student');
  const response = await request(app).post('/protected').set('Authorization', 'Bearer valid').send({});
  expect(response.status).toBe(500);
  expect(response.body).toEqual({ error: 'Internal server error' });
});
test('T-A18 production provider calls Firebase verifier with configured project (ADR-03)', async () => {
  const app = appFor({ projectId: 'cometeats-unit-fixture' });
  const response = await request(app).post('/protected').set('Authorization', 'Bearer signed-token').send({});
  expect(response.status).toBe(200);
  expect(initializeApp).toHaveBeenCalledWith({ projectId: 'cometeats-unit-fixture' }, 'cometeats-auth-cometeats-unit-fixture');
  expect(verify).toHaveBeenCalledWith('signed-token');
});
test('T-A19 reuse the matching Firebase app, not another project (ADR-03)', async () => {
  const existing = { name: 'cometeats-auth-target' };
  getApps.mockReturnValue([{ name: 'other' }, existing]);
  await request(appFor({ projectId: 'target' })).post('/protected').set('Authorization', 'Bearer valid').send({}).expect(200);
  expect(initializeApp).not.toHaveBeenCalled();
  expect(getAuth).toHaveBeenCalledWith(existing);
});
test('T-A20 emulator mode is refused so unsigned tokens cannot leak into demo (QAS-03)', () => {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = 'localhost:9099';
  expect(() => appFor()).toThrow('FIREBASE_AUTH_EMULATOR_HOST');
});
test('T-A21 ordinary token is never trusted just because development mode is enabled (ADR-03)', async () => {
  process.env.ALLOW_TEST_TOKENS = 'true';
  const response = await request(appFor({})).post('/protected').set('Authorization', 'Bearer ordinary').send({});
  expect(response.status).toBe(500);
  expect(students()).toEqual([]);
});
test('T-A22 ordinary token in development mode still uses Firebase (ADR-03)', async () => {
  process.env.ALLOW_TEST_TOKENS = 'true';
  const response = await request(appFor({ projectId: 'cometeats-unit-fixture' }))
    .post('/protected').set('Authorization', 'Bearer ordinary').send({});
  expect(response.status).toBe(200);
  expect(verify).toHaveBeenCalledWith('ordinary');
});
test('T-A23 invalid verifier configuration cannot become an authorization bypass (ADR-03)', () => {
  expect(() => appFor({ verifyIdToken: true })).toThrow('verifyIdToken must be a function');
});
test('T-A24 duplicate Authorization headers are rejected (QAS-03; header hardening)', async () => {
  const response = await request(appFor()).post('/protected')
    .set('Authorization', ['Bearer first', 'Bearer second']).send({});
  expect(response.status).toBe(401);
  expect(verify).not.toHaveBeenCalled();
  expect(students()).toEqual([]);
});


test.each([undefined, 'staging'])('T-A25 test tokens require explicit development/test environment: %s (QAS-03)', (env) => {
  process.env.ALLOW_TEST_TOKENS = 'true';
  if (env === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = env;
  expect(() => appFor()).toThrow('Test tokens require NODE_ENV');
});
test('T-A26 oversized token is rejected before verification (QAS-03; resource bound)', async () => {
  await rejected('Bearer ' + 'x'.repeat(8193), 401);
  expect(verify).not.toHaveBeenCalled();
});
test.each(['app/network-error', 'auth/internal-error', 'auth/certificate-fetch-failed'])(
  'T-A27 provider failure %s is retryable without authorizing a write (ADR-03; outage handling)', async (code) => {
    verify.mockRejectedValue(Object.assign(new Error('secret provider details'), { code }));
    const response = await request(appFor()).post('/protected').set('Authorization', 'Bearer valid').send({});
    expect(response.status).toBe(503);
    expect(response.body.code).toBe('AUTH_UNAVAILABLE');
    expect(response.headers['retry-after']).toBe('5');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(JSON.stringify(response.body)).not.toContain('secret provider details');
    expect(students()).toEqual([]);
  });
test('T-A28 invalid credentials return an auth challenge and stable error code (ADR-03)', async () => {
  verify.mockRejectedValue(Object.assign(new Error('expired'), { code: 'auth/id-token-expired' }));
  const response = await request(appFor()).post('/protected').set('Authorization', 'Bearer expired').send({});
  expect(response.status).toBe(401);
  expect(response.body.code).toBe('INVALID_TOKEN');
  expect(response.headers['www-authenticate']).toBe('Bearer realm="CometEats"');
  expect(response.headers['cache-control']).toBe('no-store');
  expect(students()).toEqual([]);
});
test('T-A29 successful protected responses are not cacheable (ADR-03; privacy safeguard)', async () => {
  const response = await request(appFor()).post('/protected').set('Authorization', 'Bearer valid').send({});
  expect(response.status).toBe(200);
  expect(response.headers['cache-control']).toBe('no-store');
});
test('T-A30 verification timeout rejects and a late result cannot save a student (ADR-03; outage handling)', async () => {
  jest.useFakeTimers();
  let finish;
  verify.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const middleware = makeTokenCheck(db, { verifyIdToken: verify, verificationTimeoutMs: 100 });
  const req = { get: () => 'Bearer slow', rawHeaders: [], student: { email: 'old@utdallas.edu' } };
  const res = { set: jest.fn().mockReturnThis(), status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  const next = jest.fn();
  const pending = middleware(req, res, next);
  await jest.advanceTimersByTimeAsync(100);
  await pending;
  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'AUTH_UNAVAILABLE' }));
  finish({ email: 'amy@utdallas.edu', email_verified: true });
  await Promise.resolve();
  expect(students()).toEqual([]);
  expect(req.student).toBeUndefined();
  expect(next).not.toHaveBeenCalled();
  expect(jest.getTimerCount()).toBe(0);
});
test.each([0, -1, 30001, '5000'])('T-A31 invalid verification timeout %s fails configuration (ADR-03)', (timeout) => {
  expect(() => appFor({ verifyIdToken: verify, verificationTimeoutMs: timeout })).toThrow('verificationTimeoutMs');
});
