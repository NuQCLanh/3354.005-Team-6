module.exports = function ratingSummary(db, dishId) {
  const r = db.prepare('SELECT ROUND(AVG(stars), 1) AS avgStars, COUNT(*) AS ratingCount FROM review WHERE dish_id = ? AND hidden = 0').get(dishId);
  return { avgStars: r.avgStars, ratingCount: r.ratingCount }; // avgStars is null when there are none
};
