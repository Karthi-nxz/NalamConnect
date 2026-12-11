/**
 * JWT authentication middleware for protected backend endpoints.
 */
const { verifyToken } = require("../utils/jwt");
const db = require("../db/database");

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  try {
    const payload = verifyToken(token);
    const user = db.findUserById(payload.sub);
    if (!user) {
      return res.status(401).json({ success: false, error: "User session is no longer valid." });
    }

    req.user = {
      user_id: user.user_id,
      name: user.name,
      country_code: user.country_code,
      mobile: user.mobile,
      phone: user.phone_e164,
      is_verified: Boolean(user.is_verified),
    };
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, error: "Invalid or expired session token." });
  }
}

module.exports = {
  requireAuth,
};
