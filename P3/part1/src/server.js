// Starts CometEats: opens the database, starts the web app, and starts the
// menu import job (every 6 hours, FR-02).

require('dotenv').config({ quiet: true });
const openDb = require('./database/db');
const createApp = require('./app');
const makeTokenCheck = require('./auth-gateway/tokenCheck'); // C5 Authorization Gateway (TokenCheck)
const { startImportSchedule } = require('./menu-import/importer');

const PORT = Number(process.env.PORT) || 3000;

const db = openDb();
const app = createApp(db, { tokenCheck: makeTokenCheck(db) });

app.listen(PORT, () => {
  console.log(`CometEats running at http://localhost:${PORT}`);
  if (process.env.IMPORT_ON_START !== 'false') startImportSchedule(db);
});
