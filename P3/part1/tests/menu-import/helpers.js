// Shared values for the import job tests.

const TARGET = { hall: 'Dining Hall West', locationId: 'loc1', date: '2026-12-11', mealPeriod: 'lunch' };
const HALL = { name: 'Dining Hall West', locationId: 'loc1' };
const URL = 'https://example.test/menu';

// A clock that moves forward one minute per call, so timestamps are predictable.
function fakeClock(start = '2026-12-11T12:00:00.000Z') {
  let t = new Date(start).getTime();
  return () => {
    const d = new Date(t);
    t += 60000;
    return d;
  };
}

// The dishes on one stored meal, as "Station: Dish" text.
function menuDishes(db, mealPeriod = 'lunch') {
  return db
    .prepare(
      `SELECT s.name || ': ' || d.name AS dish FROM menu m
       JOIN menu_dish md ON md.menu_id = m.id JOIN dish d ON d.id = md.dish_id JOIN station s ON s.id = d.station_id
       WHERE m.meal_period = ? ORDER BY s.name, d.name`
    )
    .all(mealPeriod)
    .map((r) => r.dish);
}

module.exports = { TARGET, HALL, URL, fakeClock, menuDishes };
