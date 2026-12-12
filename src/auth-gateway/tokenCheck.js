'use strict';

// firebase-admin is loaded only when a real verifier is built, so tests that inject
// a verifier do not load its ESM-only dependencies (jose) under Jest.

// Application safeguards, not Firebase plan limits.
const MAX_TOKEN_LENGTH = 8192;
const PROVIDER_ERRORS = new Set([
  'app/network-error', 'app/network-timeout', 'app/invalid-credential',
  'app/internal-error', 'auth/internal-error', 'auth/invalid-credential',
  'auth/network-request-failed', 'auth/certificate-fetch-failed',
  'auth/verification-timeout',
]);

async function verifyWithin(verify, token, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(() => verify(token)),
      new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(Object.assign(
          new Error('Verification timed out'), { code: 'auth/verification-timeout' }
        )), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function reject(res, status, code, message) {
  if (status === 401) res.set('WWW-Authenticate', 'Bearer realm="CometEats"');
  if (status === 503) res.set('Retry-After', '5');
  return res.status(status).json({ error: message, code });
}

function firebaseVerifier(projectId) {
  if (typeof projectId !== 'string' || !projectId.trim()) {
    throw new Error('Set FIREBASE_PROJECT_ID to the team Firebase project ID');
  }
  const { getApps, initializeApp } = require('firebase-admin/app');
  const { getAuth } = require('firebase-admin/auth');
  const id = projectId.trim();
  const name = `cometeats-auth-${id}`;
  const app = getApps().find((item) => item.name === name)
    || initializeApp({ projectId: id }, name);
  return (token) => getAuth(app).verifyIdToken(token);
}

function verifiedEmail(value) {
  if (typeof value !== 'string' || value.length > 254) return null;
  // Accept any valid email domain; Firebase must still verify ownership.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || /[^\x21-\x7e]/.test(value)) return null;
  return value.toLowerCase();
}

/**
 * TokenCheck interface: makeTokenCheck(db) -> Express middleware.
 * verifyIdToken is an optional test dependency, never supplied from a request.
 * Real calls verify Firebase ID-token signatures/expiry/audience before trusting claims.
 */
module.exports = function makeTokenCheck(db, options = {}) {
  const allowTestTokens = process.env.ALLOW_TEST_TOKENS === 'true';
  if (allowTestTokens && process.env.NODE_ENV === 'production') {
    throw new Error('ALLOW_TEST_TOKENS must be false in production');
  }
  if (allowTestTokens && !['development', 'test'].includes(process.env.NODE_ENV)) {
    throw new Error('Test tokens require NODE_ENV=development or test');
  }
  const timeoutMs = options.verificationTimeoutMs ?? 5000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) {
    throw new TypeError('verificationTimeoutMs must be an integer between 1 and 30000');
  }
  // The emulator accepts unsigned tokens. This component's tests inject a verifier instead.
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Unset FIREBASE_AUTH_EMULATOR_HOST for the CometEats gateway');
  }
  let verify = options.verifyIdToken;
  if (verify !== undefined && typeof verify !== 'function') {
    throw new TypeError('verifyIdToken must be a function');
  }
  if (!verify && !allowTestTokens) {
    verify = firebaseVerifier(options.projectId ?? process.env.FIREBASE_PROJECT_ID);
  }
  const saveStudent = db.prepare(`
    INSERT INTO student (email, email_verified) VALUES (?, 1)
    ON CONFLICT(email) DO UPDATE SET email_verified = 1
  `);

  return async function tokenCheck(req, res, next) {
    delete req.student;
    res.set('Cache-Control', 'no-store');
    const authHeaders = (req.rawHeaders || []).filter((value, index) =>
      index % 2 === 0 && value.toLowerCase() === 'authorization');
    const header = req.get('Authorization');
    const match = typeof header === 'string' && /^Bearer ([^\s,]+)$/i.exec(header);
    if (authHeaders.length > 1 || !match || match[1].length > MAX_TOKEN_LENGTH) {
      return reject(res, 401, 'AUTH_REQUIRED', 'Sign in with a valid Bearer token');
    }

    const token = match[1];
    let user;
    if (token.startsWith('test:')) {
      if (!allowTestTokens) {
        return reject(res, 401, 'TEST_TOKENS_DISABLED', 'Test tokens are disabled');
      }
      user = { email: token.slice(5), email_verified: true };
    } else {
      // Development test-token mode may run without Firebase, but never authorizes
      // ordinary tokens without an actual verifier.
      if (!verify) {
        try {
          verify = firebaseVerifier(options.projectId ?? process.env.FIREBASE_PROJECT_ID);
        } catch (error) {
          return next(error);
        }
      }
      try {
        user = await verifyWithin(verify, token, timeoutMs);
      } catch (error) {
        if (PROVIDER_ERRORS.has(error?.code)) {
          return reject(res, 503, 'AUTH_UNAVAILABLE', 'Sign-in verification is temporarily unavailable. Try again shortly.');
        }
        return reject(res, 401, 'INVALID_TOKEN', 'Invalid or expired sign-in token');
      }
    }

    const email = verifiedEmail(user?.email);
    if (!email) {
      return reject(res, 403, 'EMAIL_REQUIRED', 'Your account must have a valid email address');
    }
    if (user.email_verified !== true) {
      return reject(res, 403, 'EMAIL_NOT_VERIFIED', 'Verify your email first');
    }
    try {
      saveStudent.run(email);
    } catch (error) {
      return next(error);
    }
    req.student = { email };
    return next();
  };
};
