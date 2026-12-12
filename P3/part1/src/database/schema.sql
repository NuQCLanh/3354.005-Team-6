CREATE TABLE IF NOT EXISTS dining_hall (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  location_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS station (
  id      INTEGER PRIMARY KEY,
  hall_id INTEGER NOT NULL REFERENCES dining_hall(id),
  name    TEXT NOT NULL,
  UNIQUE (hall_id, name)
);
CREATE TABLE IF NOT EXISTS menu (
  id            INTEGER PRIMARY KEY,
  hall_id       INTEGER NOT NULL REFERENCES dining_hall(id),
  date          TEXT NOT NULL,
  meal_period   TEXT NOT NULL,
  last_imported TEXT NOT NULL,
  UNIQUE (hall_id, date, meal_period)
);
CREATE TABLE IF NOT EXISTS dish (
  id         INTEGER PRIMARY KEY,
  station_id INTEGER NOT NULL REFERENCES station(id),
  name       TEXT NOT NULL,
  nutrition  TEXT,
  UNIQUE (station_id, name)
);
CREATE TABLE IF NOT EXISTS menu_dish (
  menu_id INTEGER NOT NULL REFERENCES menu(id),
  dish_id INTEGER NOT NULL REFERENCES dish(id),
  PRIMARY KEY (menu_id, dish_id)
);
CREATE TABLE IF NOT EXISTS dietary_tag (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS dish_tag (
  dish_id INTEGER NOT NULL REFERENCES dish(id),
  tag_id  INTEGER NOT NULL REFERENCES dietary_tag(id),
  PRIMARY KEY (dish_id, tag_id)
);
CREATE TABLE IF NOT EXISTS student (
  email          TEXT PRIMARY KEY,
  email_verified INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS review (
  id            INTEGER PRIMARY KEY,
  dish_id       INTEGER NOT NULL REFERENCES dish(id),
  student_email TEXT NOT NULL REFERENCES student(email),
  stars         INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  text          TEXT NOT NULL DEFAULT '' CHECK (length(text) <= 280),
  date          TEXT NOT NULL,
  hidden        INTEGER NOT NULL DEFAULT 0,
  UNIQUE (dish_id, student_email, date)
);
CREATE TABLE IF NOT EXISTS review_report (
  review_id     INTEGER NOT NULL REFERENCES review(id),
  student_email TEXT NOT NULL REFERENCES student(email),
  reported_at   TEXT NOT NULL,
  PRIMARY KEY (review_id, student_email)
);
