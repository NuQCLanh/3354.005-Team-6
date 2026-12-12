// C5 Authorization Gateway (TokenCheck). PLACEHOLDER: Part 3 replaces this file.
// Until then, every protected request is refused, which is the safe default.
// See the team build guide, Part 3.

module.exports = function makeTokenCheck(db) {
  return function tokenCheck(req, res) {
    res.status(401).json({ error: 'Sign-in is not set up yet' });
  };
};
