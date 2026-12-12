// Builds the CometEats web app: the pages in /public and the API under /api.
// Each component plugs in its own router (see the team build guide, section E.1).

const path = require('path');
const express = require('express');
const menuQuery = require('./menu-service/menuQuery'); // C2 MenuService (MenuQuery)
const reviewActions = require('./review-moderation/reviewActions'); // C4 Review and Moderation (ReviewActions)

function createApp(db, { tokenCheck }) {
  const app = express();
  app.use(express.json({ limit: '10kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use('/api', menuQuery(db));
  app.use('/api', reviewActions(db, { tokenCheck }));

  // C5 sign-in check used by the sign-in page (Part 3): verified accounts only.
  app.post('/api/auth/check', tokenCheck, (req, res) => {
    res.json({ verified: true, email: req.student.email, message: 'Your verified account is ready.' });
  });

  // Unknown API address
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Bad JSON, body too large, or any other error: answer in our error format
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Server error' : 'Bad request' });
  });

  return app;
}

module.exports = createApp;
