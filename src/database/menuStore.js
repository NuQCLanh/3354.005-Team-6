function parseTags(tagCsv) {
  return tagCsv ? tagCsv.split(",") : [];
}

function listHalls(db) {
  return db.prepare("SELECT id, name FROM dining_halls ORDER BY name").all();
}

function listPeriods(db, hallId, date) {
  const rows = db
    .prepare(
      `SELECT DISTINCT meal_period FROM dining_menus WHERE dining_hall_id = ? AND date = ? ORDER BY meal_period`,
    )
    .all(hallId, date);
  return rows.map((row) => row.meal_period);
}

function getMenu(db, hallId, date, meal) {
  const rows = db
    .prepare(
      `SELECT d.id,
              d.name,
              s.name AS station,
              m.last_imported,
              (SELECT GROUP_CONCAT(t.name)
               FROM dish_tag dt
               JOIN dietary_tag t ON t.id = dt.tag_id
               WHERE dt.dish_id = d.id) AS tags
       FROM menu m
       JOIN menu_dish md ON md.menu_id = m.id
       JOIN dish d ON d.id = md.dish_id
       JOIN station s ON s.id = d.station_id
       WHERE m.hall_id = ? AND m.date = ? AND m.meal_period = ?
       ORDER BY s.name, d.name`,
    )
    .all(hallId, date, meal);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    station: row.station,
    lastImported: row.last_imported,
    tags: parseTags(row.tags),
  }));
}

function getDish(db, dishId) {
  const row = db
    .prepare(
      `SELECT d.id,
              d.name,
              d.nutrition,
              s.name AS station,
              h.name AS hall,
              (SELECT GROUP_CONCAT(t.name)
               FROM dish_tag dt
               JOIN dietary_tag t ON t.id = dt.tag_id
               WHERE dt.dish_id = d.id) AS tags
       FROM dish d
       JOIN station s ON s.id = d.station_id
       JOIN dining_hall h ON h.id = s.hall_id
       WHERE d.id = ?`,
    )
    .get(dishId);

  if (!row) return undefined;

  return {
    id: row.id,
    name: row.name,
    station: row.station,
    hall: row.hall,
    tags: parseTags(row.tags),
    nutrition: row.nutrition ? JSON.parse(row.nutrition) : null,
  };
}

function searchDishes(db, text) {
  const rows = db
    .prepare(
      `SELECT d.id,
              d.name,
              s.name AS station,
              (SELECT GROUP_CONCAT(t.name)
               FROM dish_tag dt
               JOIN dietary_tag t ON t.id = dt.tag_id
               WHERE dt.dish_id = d.id) AS tags
       FROM dish d
       JOIN station s ON s.id = d.station_id
       WHERE d.name LIKE ? COLLATE NOCASE
       ORDER BY d.name
       LIMIT 50`,
    )
    .all(`%${text}%`);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    station: row.station,
    tags: parseTags(row.tags),
  }));
}

module.exports = {
  listHalls,
  listPeriods,
  getMenu,
  getDish,
  searchDishes,
};
