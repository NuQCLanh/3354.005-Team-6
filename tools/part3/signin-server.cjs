const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const Database = require('better-sqlite3');
const makeTokenCheck = require('../../src/auth-gateway/tokenCheck');
const root = path.resolve(__dirname, '../..');

// Local diagnostic app, not the team website or reviews service.
function createSigninTestApp(db, options = {}) {
  if (process.env.ALLOW_TEST_TOKENS === 'true') {
    throw new Error('Disable ALLOW_TEST_TOKENS for real Firebase testing');
  }
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '2kb' }));
  app.get(['/', '/home'], (req, res) => res.sendFile(path.join(__dirname, 'signin-test.html')));
  app.get('/signin.css', (req, res) => res.sendFile(path.join(__dirname, 'signin.css')));
  app.get('/password-policy.mjs', (req, res) => res.sendFile(path.join(__dirname, 'password-policy.mjs')));
  app.get('/signin-test.js', (req, res) => res.sendFile(path.join(__dirname, 'signin-test.js')));
  app.get('/firebase-config.js', (req, res) => res.sendFile(path.join(root, 'public/firebase-config.js')));
  app.post('/api/auth/check', makeTokenCheck(db, options), (req, res) => {
    res.json({ verified: true, email: req.student.email, message: 'Your verified account is ready.' });
  });
  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((error, req, res, next) => {
    res.status(error.type === 'entity.parse.failed' ? 400 : 500)
      .json({ error: error.type === 'entity.parse.failed' ? 'Invalid JSON' : 'Local test server error. Check Firebase configuration.' });
  });
  return app;
}
module.exports = { createSigninTestApp };

if (require.main === module) {
  const env = path.join(root, '.env');
  if (fs.existsSync(env)) process.loadEnvFile(env);
  const db = new Database(':memory:');
  db.exec('CREATE TABLE student (email TEXT PRIMARY KEY, email_verified INTEGER)');
  try {
    const app = createSigninTestApp(db);
    const server = app.listen(3003, '127.0.0.1', () => {
      console.log('CometEats real Firebase sign-in test: http://localhost:3003');
      console.log('Test tokens disabled. Student test rows are discarded when this server stops.');
    });
    server.on('error', error => {
      console.error(error.code === 'EADDRINUSE' ? 'Port 3003 is already in use.' : error.message);
      db.close(); process.exitCode = 1;
    });
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
      server.close(() => { db.close(); process.exit(0); });
      server.closeAllConnections();
    });
  } catch (error) { db.close(); console.error(error.message); process.exitCode = 1; }
}
