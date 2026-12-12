// Today's date in Dallas as YYYY-MM-DD (the app's "day" for FR-10).
module.exports = function today(now = new Date()) {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
};
