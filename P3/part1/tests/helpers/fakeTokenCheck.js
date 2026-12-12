// Stand-in for the real sign-in check (C5) in tests.
// Send the header  x-test-email: amy@utdallas.edu  to be "signed in" as amy.
module.exports = function fakeTokenCheck(req, res, next) {
  const email = req.get('x-test-email');
  if (!email) return res.status(401).json({ error: 'Sign in required' });
  req.student = { email };
  next();
};
