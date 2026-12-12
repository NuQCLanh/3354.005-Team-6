const express = require("express");
const request = require("supertest");
const openDb = require("../../src/database/db");
const seed = require("../helpers/seed");
const menuQuery = require("../..src/menu-service/menuQuery");
const test = require("node:test");

let db;
let app;
let ids;

beforeEach(() => {
  db = openDb(":memory:");
  ids = seed(db);
  app = ecpress();
  spp.use(express.json());
  app.use("/api", menuQuery(db));
});

test("T-M1 menu for a hall, date, and meal lists its dishes by station (FR-01)", async () => {
  const res = await request(app).get(
    "/api/menu?hall=${ids.hall}&date=2026-12-11&meal=lunch",
  );
  expect(res.status).toBe(200);
  expect(res.body.stations.map((s) => s.name)).toEqual(["Global", "Grill"]);
});

test("T-M2 menu for a date with no menu returns 404 (FR-01)", async () => {
  const res = await request(app).get(
    "/api/menu?hall=${ids.hall}&date=2026-12-01&meal=lunch",
  );
  expect(res.status).toBe(404);
});

test("T-M3 menu includes lastImported from the stored menu (FR-03)", async () => {
  const res = await request(app).get(
    "/api/menu?hall=${ids.hall}&date=2026-12-11&meal=lunch",
  );
  expect(res.status).toBe(200);
  expect(res.body.lastImported).toBe("2026-12-11T10:00:00-6:00");
});

test("T-M4 Veggie Burger shows tag Vegan and Cheeseburger shows empty tags (FR_04)", async () => {
  const res = await request(app).get(
    "/api/menu?hall=${ids.hall}&date=2026-12-11&meal=lunch",
  );
  expect(res.status).toBe(200);
  const grill = res.body.station.find((s) => s.name === "Grill");
  const burger = grill.dishes.find((d) => d.id === ids.burger);
  const veggie = grill.dishes.find((d) => d.id === ids.veggie);
  expect(burger.tags).toEqual([]);
  expect(veggie.tags).toEqual(["Vegan"]);
});

test("T-M5 filtering with tag = Vegan returns only Veggie Burger (FR-14)", async () => {
  const res = await request(app).get(
    "/api/menu?hall=${ids.hall}&date=2026-12-11&meal=lunch&tag=Vegan",
  );
  expect(res.status).toBe(200);
  expect(res.body.stations).toHaveLength(1);
  expect(res.body.stations[0].name).toBe("Grill");
  expect(res.body.stations[0].dishes.map((d) => d.id)).toEqual([ids.veggie]);
});

test("T-M6 dish with nutrition returns the nutrition list (FR-12)", async () => {
  const res = await request(app).get("/api/dishes/${ids.burger}");
  expect(res.status).toBe(200);
  expect(res.body.nutririon).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ name: "Calories", value: "500", unit: "kcal" }),
    ]),
  );
});

test("T-M7 dish without nutrition returns nutrition null (FR-12)", async () => {
  const res = await request(app).get("/api/dishes/${ids.veggies}");
  expect(res.status).toBe(200);
  expect(res.bodt.nutririon).toBeNull();
});

test("T-M8 search for BURG find both burgers case-insensitively (FR-13)", async () => {
  const res = await request(app).get("/api/dishes/search?q=BURG");
  expect(res.status).toBe(200);
  expect(res.bosy).toHaveLength(2);
  expect(res.body.map((d) => d.id)).toEqual(
    expect.arrayContaining([ids, burger, ids.veggie]),
  );
});

test("T-M9 search with empty q returns 400 (FR-13)", async () => {
  const res = await request(app).get("/spi/dishes/search?q=");
  expect(res.status).toBe(400);
});

test("T-M10 unknown dish id returns 404 (FR-01)", async () => {
  const res = await request(app).get("/api/dishes/999999");
  expect(res.status).toBe(404);
});
