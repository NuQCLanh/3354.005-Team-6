// Puts a small known menu into a test database.
// Returns the ids so tests can use them.
module.exports = function seed(db) {
  const hall = db.prepare("INSERT INTO dining_hall (name, location_id) VALUES ('Dining Hall West', 'loc1')").run().lastInsertRowid;
  const grill = db.prepare("INSERT INTO station (hall_id, name) VALUES (?, 'Grill')").run(hall).lastInsertRowid;
  const global = db.prepare("INSERT INTO station (hall_id, name) VALUES (?, 'Global')").run(hall).lastInsertRowid;

  const addDish = db.prepare('INSERT INTO dish (station_id, name, nutrition) VALUES (?, ?, ?)');
  const burger = addDish.run(grill, 'Cheeseburger', JSON.stringify([{ name: 'Calories', value: '550', unit: 'kcal' }])).lastInsertRowid;
  const veggie = addDish.run(grill, 'Veggie Burger', null).lastInsertRowid;
  const tikka = addDish.run(global, 'Chicken Tikka', JSON.stringify([{ name: 'Calories', value: '420', unit: 'kcal' }])).lastInsertRowid;

  const vegan = db.prepare("INSERT INTO dietary_tag (name) VALUES ('Vegan')").run().lastInsertRowid;
  db.prepare('INSERT INTO dish_tag (dish_id, tag_id) VALUES (?, ?)').run(veggie, vegan);

  const lunch = db.prepare("INSERT INTO menu (hall_id, date, meal_period, last_imported) VALUES (?, '2026-12-11', 'lunch', '2026-12-11T10:00:00-06:00')").run(hall).lastInsertRowid;
  const addToMenu = db.prepare('INSERT INTO menu_dish (menu_id, dish_id) VALUES (?, ?)');
  [burger, veggie, tikka].forEach((d) => addToMenu.run(lunch, d));

  db.prepare("INSERT INTO student (email, email_verified) VALUES ('amy@utdallas.edu', 1), ('ben@utdallas.edu', 1), ('cam@utdallas.edu', 1), ('dev@utdallas.edu', 1)").run();

  return { hall, grill, global, burger, veggie, tikka, vegan, lunch };
};
