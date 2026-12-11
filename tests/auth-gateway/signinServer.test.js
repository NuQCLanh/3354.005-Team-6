const request = require('supertest');
const Database = require('better-sqlite3');
const { createSigninTestApp } = require('../../tools/part3/signin-server.cjs');
let db;
const previous = process.env.ALLOW_TEST_TOKENS;
beforeEach(() => {
  process.env.ALLOW_TEST_TOKENS = 'false';
  db = new Database(':memory:');
  db.exec('CREATE TABLE student (email TEXT PRIMARY KEY, email_verified INTEGER)');
});
afterEach(() => {
  db.close();
  if (previous === undefined) delete process.env.ALLOW_TEST_TOKENS;
  else process.env.ALLOW_TEST_TOKENS = previous;
});
function app(verified = true) {
  return createSigninTestApp(db, { verifyIdToken: async () => ({ email: 'amy@utdallas.edu', email_verified: verified }) });
}
test('T-L1 test page is served without exposing local environment files (local test harness)', async () => {
  await request(app()).get('/').expect(200).expect('Content-Type', /html/);
  await request(app()).get('/.env').expect(404);
});
test('T-L2 a verified UTD identity passes the real C5 route with mocked provider (FR-08)', async () => {
  const result = await request(app()).post('/api/auth/check').set('Authorization', 'Bearer valid');
  expect(result.status).toBe(200);
  expect(result.body).toMatchObject({ verified: true, email: 'amy@utdallas.edu' });
  expect(db.prepare('SELECT email_verified FROM student').get()).toEqual({ email_verified: 1 });
});
test('T-L3 unverified identity cannot pass the local check (CON-01)', async () => {
  await request(app(false)).post('/api/auth/check').set('Authorization', 'Bearer unverified').expect(403);
  expect(db.prepare('SELECT COUNT(*) AS n FROM student').get().n).toBe(0);
});
test('T-L4 test tokens cannot pass the real-sign-in test route (QAS-03)', async () => {
  await request(app()).post('/api/auth/check').set('Authorization', 'Bearer test:amy@utdallas.edu').expect(401);
  expect(db.prepare('SELECT COUNT(*) AS n FROM student').get().n).toBe(0);
});
test('T-L5 local test server refuses test-token bypass configuration (QAS-03)', () => {
  process.env.ALLOW_TEST_TOKENS = 'true';
  expect(() => app()).toThrow('Disable ALLOW_TEST_TOKENS');
});
test('T-L6 malformed JSON produces a controlled error (guide E.4)', async () => {
  const result = await request(app()).post('/api/auth/check').set('Content-Type', 'application/json').send('{');
  expect(result.status).toBe(400);
  expect(result.body).toEqual({ error: 'Invalid JSON' });
});
