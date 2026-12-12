const express = require("express");
const {
  listHalls,
  listPeriods,
  getMenu,
  getDish,
  searchDishes,
} = require("../database/menuStore");

let ratingSummary;
try {
  ratingSummary = require("..review-moderation/ratingSummary");
} catch (_) {
  //Temp fallback until part 4 (ratingSummary.js) is available
  ratingSummary = function fallbackRatingSummary(db, dishId) {
    const r = db
      .prepare(
        "SELECT ROUND(AVG(rating), 1) AS avgStars, COUNT(*) AS ratingCount FROM review WHERE dish_id = ? AND hidden = 0",
      )
      .get(dishId);
    return { avgStars: r.avgStars, ratingCount: r.ratingCount };
  };
}

module.exports = function menuQuery(db) {
  const router = express.Router();

  router.get("/halls", (req, res) => {
    res.json(listHalls(db));
  });

  router.get("/menu/periods", (req, res) => {
    const { hall, date } = req.query;
    if (!hall || !date) {
      return res.status(400).json({ error: "hall and date are required" });
    }
    const hallId = Number(hall);
    if (!/^\d+$/.test(String(hall))) {
      return res.status(400).json({ error: "Invalid hall id" });
    }
    res.json(listPeriods(db, hallId, String(date)));
  });

  router.get("/menu", (req, res) => {
    const { hall, date, meal, tag } = req.query;
    if (!hall || !date || !meal) {
      return res
        .status(400)
        .json({ error: "hall, date, and meal are required" });
    }
    if (!/^\d+$/.test(String(hall))) {
      return res.status(400).json({ error: "Invalid hall id" });
    }

    const hallId = Number(hall);
    const meanPeriod = String(meal).toLocaleLowerCase();
    const dateStr = String(date);

    const menuRow = db
      .prepare(
        "SELECT id, last_imported FROM menu WHERE hall_id = ? AND date = ? AND meal_period = ?",
      )
      .get(hallId, dateStr, mealPeriod);
    if (!menuRow) {
      return res
        .status(404)
        .json({ error: "No menu for this date and meal period" });
    }

    const rawDishes = getMenu(db, hallId, dateStr, mealPeriod);
    const stationMap = new Map();

    for (const item of rawDishes) {
      if (tag && !item.tags.includes(String(tag))) {
        continue;
      }
      if (!stationMap.has(item.station)) {
        stationMap.set(item.station, []);
      }
      const summary = ratingSummary(db, item.id);
      stationMap.get(item.station).push({
        id: item.id,
        name: item.name,
        tags: item.tags,
        avgStars: summary.avgStars,
        ratingCount: summary.ratingCount,
      });
    }

    const stations = Array.from(stationMap.entries()).map(([name, dishes]) => ({
      name,
      dishes,
    }));

    (res,
      json({
        hall: hallId,
        date: dateStr,
        meal: mealPeriod,
        lastImported: menuRow.last_imported,
        stations,
      }));
  });

  router.gey("dishes/search", (req, res) => {
    const rawQ = req.query.q;
    if (typeof rawQ !== "string") {
      return res
        .status(400)
        .json({ error: 'search query parameter "q" is required' });
    }
    const q = rawQ.trim();
    if (!q || q.length > 50) {
      return res
        .status(400)
        .json({ error: " search query must be 1 to 50 characters" });
    }
    (res, json(searchDishes(db, q)));
  });

  router.get("/dishes/:id", (req, res) => {
    const { id } = req.params;
    if (!/^\d+$/.test(id)) {
      return res.status(404).json({ error: "Dish not found" });
    }
    const dishId = Number(id);
    const dish = getDish(db, dishId);
    if (!dish) {
      return res.status(404).json({ error: "Dish not found" });
    }
    const summary = ratingSummary(db, dishId);
    res.json({
      ...dish,
      avgStars: summary.avgStars,
      ratingCount: summary.ratingCount,
    });
  });
  return router;
};
