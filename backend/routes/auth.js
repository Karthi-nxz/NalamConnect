/**
 * Auth routes — Free Development Mode OTP Authentication
 *
 * POST /api/auth/send-otp   — Generates & hashes a 6-digit OTP and logs it in dev terminal
 * POST /api/auth/verify-otp — Verifies OTP, persists user in SQLite, issues JWT
 * GET  /api/auth/me         — Validates JWT and returns current authenticated user
 * POST /api/auth/logout     — Stateless logout acknowledgment
 */
const express = require("express");
const router = express.Router();

const otpService = require("../services/otp-service");
const { requireAuth } = require("../middleware/auth");
const db = require("../db/database");

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

// POST /api/auth/send-otp
router.post("/send-otp", async (req, res) => {
  try {
    const { mobile, countryCode = "+91", name, isSignup = false } = req.body || {};
    const result = await otpService.requestOtp({
      countryCode,
      mobile,
      name,
      isSignup: Boolean(isSignup),
      clientIp: getClientIp(req),
    });

    if (result.retryAfterSeconds) {
      res.set("Retry-After", String(result.retryAfterSeconds));
    }
    return res.status(result.status).json(result.body);
  } catch (err) {
    console.error("[Auth] Error in /send-otp:", err.message);
    return res.status(500).json({ success: false, error: "Unable to process OTP request." });
  }
});

// POST /api/auth/verify-otp
router.post("/verify-otp", (req, res) => {
  try {
    const { mobile, countryCode = "+91", otp, name } = req.body || {};
    const result = otpService.verifyOtp({
      countryCode,
      mobile,
      otp,
      name,
      clientIp: getClientIp(req),
    });

    if (result.retryAfterSeconds) {
      res.set("Retry-After", String(result.retryAfterSeconds));
    }
    return res.status(result.status).json(result.body);
  } catch (err) {
    console.error("[Auth] Error in /verify-otp:", err.message);
    return res.status(500).json({ success: false, error: "Unable to verify OTP." });
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
  try {
    const profile = db.getUserProfile(req.user.user_id);
    const profileCompletion = db.getProfileCompletion(profile);
    const displayName =
      req.user.name && req.user.name !== "User"
        ? req.user.name
        : profile?.name || req.user.name || "User";

    return res.json({
      success: true,
      user: { ...req.user, name: displayName },
      profileCompleted: profileCompletion.isComplete,
      profileCompletion,
    });
  } catch (err) {
    console.error("[Auth] Error in /me:", err.message);
    return res.status(500).json({ success: false, error: "Unable to load authenticated account." });
  }
});

// POST /api/auth/logout
router.post("/logout", (_req, res) => {
  return res.json({ success: true, message: "Logged out successfully." });
});

module.exports = router;
