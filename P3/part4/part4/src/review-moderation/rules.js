const MAX_TEXT = 280;          // FR-10
const HIDE_AFTER_REPORTS = 3;  // FR-09

// returns null if OK, or an error message
function checkReview(body) {
  const { stars, text } = body || {};
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return 'Stars must be a whole number from 1 to 5';
  }
  if (text !== undefined && text !== null) {
    if (typeof text !== 'string') return 'Review text must be a string';
    if (text.trim().length > MAX_TEXT) return `Review text must be at most ${MAX_TEXT} characters`;
  }
  return null;
}

module.exports = { checkReview, MAX_TEXT, HIDE_AFTER_REPORTS };
