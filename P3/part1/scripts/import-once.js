// Runs one real import from Dine On Campus into the app's database and prints what it got.
// Usage:  npm run import                 (today)
//         npm run import -- 2026-12-11   (a given date)
// Use it to fill the database before a demo.

require('dotenv').config({ quiet: true });
const openDb = require('../src/database/db');
const { importAll } = require('../src/menu-import/importer');
const today = require('../src/util/today');

const date = process.argv[2] || today();
const db = openDb();

importAll(db, date).then((results) => {
  console.log(`Import for ${date}:`);
  for (const r of results) {
    console.log(`  ${r.hall} / ${r.mealPeriod || '-'}: ${r.status}, ${r.dishes} dishes${r.error ? ` (${r.error})` : ''}`);
  }
  const sample = db
    .prepare(
      `SELECT m.meal_period, s.name AS station, d.name, d.nutrition IS NOT NULL AS has_nutrition,
              (SELECT GROUP_CONCAT(t.name) FROM dish_tag dt JOIN dietary_tag t ON t.id = dt.tag_id WHERE dt.dish_id = d.id) AS tags
       FROM menu m JOIN menu_dish md ON md.menu_id = m.id JOIN dish d ON d.id = md.dish_id JOIN station s ON s.id = d.station_id
       WHERE m.date = ? ORDER BY m.meal_period, s.name, d.name LIMIT 10`
    )
    .all(date);
  console.log('\nFirst dishes stored:');
  for (const d of sample) console.log(`  [${d.meal_period}] ${d.station}: ${d.name}  tags=${d.tags || '-'}  nutrition=${d.has_nutrition ? 'yes' : 'no'}`);
  const counts = db.prepare('SELECT COUNT(*) AS dishes, SUM(nutrition IS NOT NULL) AS withNutrition FROM dish').get();
  console.log(`\nDishes in database: ${counts.dishes} (${counts.withNutrition || 0} with nutrition facts)`);
  db.close();
});
