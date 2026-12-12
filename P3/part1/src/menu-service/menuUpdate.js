// MenuUpdate interface (P2 section 6.3): how the import job (C3) saves a menu.
// Provided by MenuService (C2) and stored through the database (C6).

// Saves one imported meal (for example Dining Hall West, 2026-12-11, lunch).
// Everything happens in one transaction: if anything fails, nothing changes.
//
//   - The dining hall, stations, dishes and tags are created if they are new.
//   - A dish keeps the same id every day it is served, so its reviews build up (FR-07).
//   - Nutrition is updated to the latest import (FR-12).
//   - The meal's dish list is replaced, and last_imported is set to importedAt (FR-03).
function replaceMenu(db, { hall, locationId, date, mealPeriod }, dishes, importedAt) {
  const save = db.transaction(() => {
    db.prepare('INSERT INTO dining_hall (name, location_id) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET location_id = excluded.location_id').run(hall, locationId);
    const hallId = db.prepare('SELECT id FROM dining_hall WHERE name = ?').get(hall).id;

    db.prepare(
      `INSERT INTO menu (hall_id, date, meal_period, last_imported) VALUES (?, ?, ?, ?)
       ON CONFLICT(hall_id, date, meal_period) DO UPDATE SET last_imported = excluded.last_imported`
    ).run(hallId, date, mealPeriod, importedAt);
    const menuId = db.prepare('SELECT id FROM menu WHERE hall_id = ? AND date = ? AND meal_period = ?').get(hallId, date, mealPeriod).id;
    db.prepare('DELETE FROM menu_dish WHERE menu_id = ?').run(menuId);

    const addStation = db.prepare('INSERT OR IGNORE INTO station (hall_id, name) VALUES (?, ?)');
    const findStation = db.prepare('SELECT id FROM station WHERE hall_id = ? AND name = ?');
    const addDish = db.prepare(
      `INSERT INTO dish (station_id, name, nutrition) VALUES (?, ?, ?)
       ON CONFLICT(station_id, name) DO UPDATE SET nutrition = excluded.nutrition`
    );
    const findDish = db.prepare('SELECT id FROM dish WHERE station_id = ? AND name = ?');
    const addToMenu = db.prepare('INSERT OR IGNORE INTO menu_dish (menu_id, dish_id) VALUES (?, ?)');
    const addTag = db.prepare('INSERT OR IGNORE INTO dietary_tag (name) VALUES (?)');
    const findTag = db.prepare('SELECT id FROM dietary_tag WHERE name = ?');
    const clearDishTags = db.prepare('DELETE FROM dish_tag WHERE dish_id = ?');
    const addDishTag = db.prepare('INSERT OR IGNORE INTO dish_tag (dish_id, tag_id) VALUES (?, ?)');

    for (const d of dishes) {
      addStation.run(hallId, d.station);
      const stationId = findStation.get(hallId, d.station).id;
      addDish.run(stationId, d.name, d.nutrition ? JSON.stringify(d.nutrition) : null);
      const dishId = findDish.get(stationId, d.name).id;
      addToMenu.run(menuId, dishId);
      clearDishTags.run(dishId);
      for (const tag of d.tags || []) {
        addTag.run(tag);
        addDishTag.run(dishId, findTag.get(tag).id);
      }
    }
    return menuId;
  });
  return save();
}

// When the stored menu for a meal was last imported, or null if never (FR-03).
function lastImported(db, { hall, date, mealPeriod }) {
  const row = db
    .prepare(
      `SELECT m.last_imported FROM menu m JOIN dining_hall h ON h.id = m.hall_id
       WHERE h.name = ? AND m.date = ? AND m.meal_period = ?`
    )
    .get(hall, date, mealPeriod);
  return row ? row.last_imported : null;
}

module.exports = { replaceMenu, lastImported };
