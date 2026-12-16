// Lets async route handlers throw – Express 4 needs the error forwarded manually.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
