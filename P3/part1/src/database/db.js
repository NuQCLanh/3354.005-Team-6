const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DEFAULT_FILE = path.join(__dirname, '..', '..', 'data', 'cometeats.db');

// openDb()            -> the real database file (data/cometeats.db)
// openDb(':memory:')  -> a fresh, empty database for tests
module.exports = function openDb(file = process.env.DB_FILE || DEFAULT_FILE) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  return db;
};
