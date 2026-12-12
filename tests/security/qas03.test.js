'use strict';

// Integration tests: require the real Part 1 database/seed/app and Part 4 routes.
// Missing production files fail this suite; they are never replaced by passing stubs.
const request = require('supertest');
const makeTokenCheck = require('../../src/auth-gateway/tokenCheck');
const createSecurityApp = require('./createSecurityApp');

const cases = [
  { id: 'T-Q01', name: 'missing token', auth: null, status: 401, source: 'FR-08, ADR-03' },
  { id: 'T-Q02', name: 'Bearer without token', auth: 'Bearer', status: 401, source: 'ADR-03' },
  { id: 'T-Q03', name: 'random token', auth: 'Bearer random', status: 401, source: 'ADR-03' },
  { id: 'T-Q04', name: 'expired token', auth: 'Bearer expired', status: 401, source: 'ADR-03' },
  // Any verified domain is allowed (report 3.3), so Q05/Q06 test malformed identity claims instead.
  { id: 'T-Q05', name: 'malformed email claim', auth: 'Bearer malformed', status: 403, source: 'FR-08' },
  { id: 'T-Q06', name: 'verification claim is text, not true', auth: 'Bearer textclaim', status: 403, source: 'CON-01, ADR-03' },
  { id: 'T-Q07', name: 'unverified email', auth: 'Bearer unverified', status: 403, source: 'CON-01' },
  { id: 'T-Q08', name: 'development token with mode off', auth: 'Bearer test:amy@utdallas.edu', status: 401, source: 'QAS-03' },
  { id: 'T-Q09', name: 'stars 0', body: { stars: 0 }, status: 400, source: 'FR-05' },
  { id: 'T-Q10', name: 'stars 6', body: { stars: 6 }, status: 400, source: 'FR-05' },
  { id: 'T-Q11', name: 'fractional stars', body: { stars: 3.5 }, status: 400, source: 'FR-05; guide Part 4' },
  { id: 'T-Q12', name: 'string stars', body: { stars: '5' }, status: 400, source: 'FR-05; guide Part 4' },
  { id: 'T-Q13', name: 'missing stars', body: { text: 'Good' }, status: 400, source: 'FR-05' },
  { id: 'T-Q14', name: '281 characters', body: { stars: 4, text: 'x'.repeat(281) }, status: 400, source: 'FR-10' },
  { id: 'T-Q15', name: 'object instead of text', body: { stars: 4, text: { a: 1 } }, status: 400, source: 'FR-10; guide Part 4' },
  { id: 'T-Q16', name: 'unknown dish', dish: '999999', status: 404, source: 'FR-05; guide Part 4' },
  { id: 'T-Q17', name: 'SQL-like dish ID', dish: '1 OR 1=1', status: 404, source: 'guide E.2, Part 4' },
  { id: 'T-Q18', name: 'malformed JSON', raw: '{"stars":', status: 400, source: 'guide E.4; QAS-03' },
  { id: 'T-Q19', name: 'unknown review report', report: '999999', status: 404, source: 'FR-11; guide Part 4' },
  { id: 'T-Q20', name: 'second review same day', duplicate: true, status: 409, source: 'FR-10' },
];

describe('QAS-03: 20 crafted requests through the full app; real middleware, mocked provider', () => {
  let db, app, ids;
  const originalMode = process.env.ALLOW_TEST_TOKENS;
  beforeEach(() => {
    process.env.ALLOW_TEST_TOKENS = 'false';
    const openDb = require('../../src/database/db');
    const seed = require('../helpers/seed');
    db = openDb(':memory:');
    ids = seed(db);
    // Seed contract supplies dishes/students, not reviews or reports.
    expect(db.prepare('SELECT COUNT(*) AS n FROM review').get().n).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS n FROM review_report').get().n).toBe(0);
    const claims = {
      valid: { email: 'amy@utdallas.edu', email_verified: true },
      malformed: { email: 'x@evil.com@utdallas.edu', email_verified: true },
      textclaim: { email: 'amy@utdallas.edu', email_verified: 'true' },
      unverified: { email: 'amy@utdallas.edu', email_verified: false },
    };
    const verifyIdToken = jest.fn(async (token) => {
      if (!Object.prototype.hasOwnProperty.call(claims, token)) throw new Error('Invalid or expired token');
      return claims[token];
    });
    const tokenCheck = makeTokenCheck(db, { verifyIdToken });
    app = createSecurityApp(db, tokenCheck);
  });
  afterEach(() => {
    if (db) db.close();
    db = undefined;
    if (originalMode === undefined) delete process.env.ALLOW_TEST_TOKENS;
    else process.env.ALLOW_TEST_TOKENS = originalMode;
  });

  function snapshot() {
    return {
      reviews: db.prepare('SELECT * FROM review ORDER BY id').all(),
      reports: db.prepare('SELECT * FROM review_report ORDER BY review_id, student_email').all(),
    };
  }

  test.each(cases)('$id $name ($source)', async (item) => {
    if (item.duplicate) {
      const accepted = await request(app).post(`/api/dishes/${ids.burger}/reviews`)
        .set('Authorization', 'Bearer valid').send({ stars: 4, text: 'First valid review' });
      expect(accepted.status).toBe(201);
      expect(snapshot().reviews).toHaveLength(1);
    }
    const before = snapshot();
    const path = item.report
      ? `/api/reviews/${item.report}/report`
      : `/api/dishes/${encodeURIComponent(item.dish ?? ids.burger)}/reviews`;
    let req = request(app).post(path);
    const auth = item.auth === undefined ? 'Bearer valid' : item.auth;
    if (auth !== null) req = req.set('Authorization', auth);
    if (item.raw !== undefined) req = req.set('Content-Type', 'application/json').send(item.raw);
    else req = req.send(item.body ?? { stars: 4, text: 'Good' });
    const response = await req;
    expect(response.status).toBe(item.status);
    expect(response.body.error).toEqual(expect.any(String));
    expect(snapshot()).toEqual(before);
    expect(snapshot().reviews).toHaveLength(item.duplicate ? 1 : 0);
    expect(snapshot().reports).toHaveLength(0);
  });
});
