const express = require('express');
const store = require('../database/reviewStore');
const today = require('../util/today');
const { checkReview, HIDE_AFTER_REPORTS } = require('./rules');

const isId = (value) => /^\d+$/.test(value);
const isDuplicate = (err) =>
  ['SQLITE_CONSTRAINT_UNIQUE', 'SQLITE_CONSTRAINT_PRIMARYKEY'].includes(err.code);
const author = (email) => email.split('@')[0]; // never show full emails

module.exports = function reviewActions(db, { tokenCheck }) {
  const router = express.Router();
  const dishFound = (id) => isId(id) && store.dishExists(db, Number(id));

  router.get('/dishes/:id/reviews', (req, res) => {
    if (!dishFound(req.params.id)) return res.status(404).json({ error: 'Dish not found' });
    const rows = store.listReviews(db, Number(req.params.id));
    res.json(rows.map((r) => ({
      id: r.id, stars: r.stars, text: r.text, date: r.date, author: author(r.student_email),
    })));
  });

  router.post('/dishes/:id/reviews', tokenCheck, (req, res) => {
    if (!dishFound(req.params.id)) return res.status(404).json({ error: 'Dish not found' });
    const problem = checkReview(req.body);
    if (problem) return res.status(400).json({ error: problem });

    const { email } = req.student;
    const review = { dishId: Number(req.params.id), email, date: today() };
    const already = () => res.status(409).json({ error: 'You already reviewed this dish today' });
    if (store.hasReviewed(db, review)) return already();

    const stars = req.body.stars;
    const text = (req.body.text || '').trim();
    try {
      const id = Number(store.addReview(db, { ...review, stars, text }));
      res.status(201).json({ id, stars, text, date: review.date, author: author(email) });
    } catch (err) {
      if (isDuplicate(err)) return already();
      throw err;
    }
  });

  router.post('/reviews/:id/report', tokenCheck, (req, res) => {
    const { id } = req.params;
    const found = isId(id) && store.findReview(db, Number(id));
    if (!found) return res.status(404).json({ error: 'Review not found' });

    const report = { reviewId: found.id, email: req.student.email, at: new Date().toISOString() };
    const already = () => res.status(409).json({ error: 'You already reported this review' });
    if (store.hasReported(db, report)) return already();

    try {
      store.addReport(db, report);
    } catch (err) {
      if (isDuplicate(err)) return already();
      throw err;
    }
    const reportCount = store.countReports(db, found.id);
    const hidden = reportCount >= HIDE_AFTER_REPORTS;
    if (hidden) store.hideReview(db, found.id);
    res.status(201).json({ reportCount, hidden });
  });

  return router;
};
