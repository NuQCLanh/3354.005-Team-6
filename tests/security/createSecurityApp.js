'use strict';

/**
 * The only integration seam to confirm with Part 1 when src/app.js arrives.
 * Expected factory: createApp(db, { tokenCheck }) -> full Express application.
 * Do not replace this with a fake review router: QAS-03 must exercise C4 + C6.
 */
module.exports = function createSecurityApp(db, tokenCheck) {
  const createApp = require('../../src/app');
  if (typeof createApp !== 'function') {
    throw new TypeError('Confirm src/app.js exports createApp(db, { tokenCheck }) with Part 1');
  }
  const app = createApp(db, { tokenCheck });
  if (!app || typeof app.listen !== 'function') {
    throw new TypeError('src/app.js must return the full Express app, without listening');
  }
  return app;
};
