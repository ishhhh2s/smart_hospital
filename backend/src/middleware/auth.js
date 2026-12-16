const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const HttpError = require('../utils/httpError');

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';

/**
 * Two-step login (matches "Login <<include>> Select Role" in the use-case diagram):
 *   1. /auth/login       -> token with roleConfirmed:false
 *   2. /auth/select-role -> token with roleConfirmed:true  (needed for every other route)
 */
function signToken(user, { roleConfirmed, remember }) {
  return jwt.sign(
    { uid: user.user_id, role: user.role, name: user.name, pid: user.patient_id || null, did: user.doctor_id || null, rc: !!roleConfirmed },
    SECRET,
    { expiresIn: remember ? '30d' : '12h' }
  );
}

function buildAuth(allowPending) {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : null;
      if (!token) throw new HttpError(401, 'Please log in to continue');

      let payload;
      try {
        payload = jwt.verify(token, SECRET);
      } catch {
        throw new HttpError(401, 'Your session has expired. Please log in again');
      }
      if (!payload.rc && !allowPending) throw new HttpError(403, 'Please select your role to continue');

      const [[u]] = await pool.query('SELECT user_id, role, is_active FROM users WHERE user_id = ?', [payload.uid]);
      if (!u || !u.is_active) throw new HttpError(401, 'This account is no longer active');

      req.user = { id: payload.uid, role: u.role, name: payload.name, patientId: payload.pid, doctorId: payload.did };
      next();
    } catch (err) {
      next(err);
    }
  };
}

const authenticate = buildAuth(false);
const authenticatePending = buildAuth(true);

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'You do not have permission to do this'));
  next();
};

module.exports = { signToken, authenticate, authenticatePending, authorize };
