module.exports = {
  dishExists(db, dishId) {
    return !!db.prepare('SELECT 1 FROM dish WHERE id = ?').get(dishId);
  },
  hasReviewed(db, { dishId, email, date }) {
    return !!db.prepare('SELECT 1 FROM review WHERE dish_id = ? AND student_email = ? AND date = ?')
      .get(dishId, email, date);
  },
  addReview(db, { dishId, email, stars, text, date }) {
    return db.prepare('INSERT INTO review (dish_id, student_email, stars, text, date, hidden) VALUES (?, ?, ?, ?, ?, 0)')
      .run(dishId, email, stars, text, date).lastInsertRowid;
  },
  listReviews(db, dishId) {
    return db.prepare('SELECT id, stars, text, date, student_email FROM review WHERE dish_id = ? AND hidden = 0 ORDER BY date DESC, id DESC')
      .all(dishId);
  },
  findReview(db, reviewId) {
    return db.prepare('SELECT * FROM review WHERE id = ?').get(reviewId);
  },
  hasReported(db, { reviewId, email }) {
    return !!db.prepare('SELECT 1 FROM review_report WHERE review_id = ? AND student_email = ?').get(reviewId, email);
  },
  addReport(db, { reviewId, email, at }) {
    db.prepare('INSERT INTO review_report (review_id, student_email, reported_at) VALUES (?, ?, ?)')
      .run(reviewId, email, at);
  },
  countReports(db, reviewId) {
    return db.prepare('SELECT COUNT(*) AS n FROM review_report WHERE review_id = ?').get(reviewId).n;
  },
  hideReview(db, reviewId) {
    db.prepare('UPDATE review SET hidden = 1 WHERE id = ?').run(reviewId);
  },
};
