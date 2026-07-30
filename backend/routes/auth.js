/**
 * Auth routes — Mobile number + OTP login (MSG91 SMS gateway)
 *
 * POST /api/auth/send-otp   — Sends real OTP via MSG91 (falls back to dev mode if key not set)
 * POST /api/auth/verify-otp — Verifies OTP
 */

const express = require("express");
const https = require("https");
const router = express.Router();

// ─── Config ───────────────────────────────────────────────────────────────────
const MSG91_API_KEY    = process.env.MSG91_API_KEY    || "";
const MSG91_TEMPLATE_ID = process.env.MSG91_TEMPLATE_ID || "";
const OTP_LENGTH       = parseInt(process.env.MSG91_OTP_LENGTH  || "6", 10);
const OTP_EXPIRY_MIN   = parseInt(process.env.MSG91_OTP_EXPIRY  || "5", 10);

const USE_REAL_SMS = MSG91_API_KEY && MSG91_API_KEY !== "your_msg91_api_key_here";

// ─── In-memory OTP store (use Redis in production) ────────────────────────────
// { mobile: { otp, expiresAt, name } }
const otpStore = new Map();

// ─── Mock registered users (replace with DB in production) ───────────────────
const registeredUsers = new Map([
  ["9876543210", { name: "Arjun Kumar" }],
  ["8765432109", { name: "Priya Lakshmi" }],
]);

// ─── Helpers ──────────────────────────────────────────────────────────────────
function generateOtp() {
  const max = Math.pow(10, OTP_LENGTH);
  const min = Math.pow(10, OTP_LENGTH - 1);
  return String(Math.floor(min + Math.random() * (max - min)));
}

/**
 * Send OTP via MSG91 REST API
 * Docs: https://docs.msg91.com/reference/send-otp
 */
function sendSmsViaMSG91(mobile, otp) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      template_id: MSG91_TEMPLATE_ID,
      mobile: `91${mobile}`,     // MSG91 expects country code prefix
      authkey: MSG91_API_KEY,
      otp,
      otp_length: OTP_LENGTH,
      otp_expiry: OTP_EXPIRY_MIN,
    });

    const options = {
      hostname: "control.msg91.com",
      path: "/api/v5/otp",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
        "authkey": MSG91_API_KEY,
      },
    };

    const req = https.request(options, (res) => {
      let body = "";
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        try {
          const parsed = JSON.parse(body);
          if (parsed.type === "success") {
            resolve({ success: true });
          } else {
            reject(new Error(parsed.message || "MSG91 error"));
          }
        } catch {
          reject(new Error("Invalid response from MSG91"));
        }
      });
    });

    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

// ─── POST /api/auth/send-otp ──────────────────────────────────────────────────
router.post("/send-otp", async (req, res) => {
  const { mobile, name, isSignup } = req.body;

  if (!mobile || !/^\d{10}$/.test(mobile)) {
    return res.status(400).json({ success: false, error: "Enter a valid 10-digit mobile number." });
  }

  // Register new user for signup
  if (isSignup && !registeredUsers.has(mobile)) {
    registeredUsers.set(mobile, { name: name || "User" });
  }

  const user = registeredUsers.get(mobile);
  const userName = user?.name || name || "User";

  const otp = generateOtp();
  otpStore.set(mobile, {
    otp,
    expiresAt: Date.now() + OTP_EXPIRY_MIN * 60 * 1000,
    name: userName,
  });

  // ── Send via MSG91 or fall back to dev mode ───────────────────────────────
  if (USE_REAL_SMS) {
    try {
      await sendSmsViaMSG91(mobile, otp);
      console.log(`[Auth] OTP sent via MSG91 to +91${mobile}`);
      return res.json({
        success: true,
        message: `OTP sent to +91-${mobile.slice(0, 3)}XXXXXXX${mobile.slice(-2)}`,
      });
    } catch (err) {
      console.error("[Auth] MSG91 send failed:", err.message);
      // Clean up so the user can retry
      otpStore.delete(mobile);
      return res.status(502).json({
        success: false,
        error: `Failed to send OTP: ${err.message}. Please try again.`,
      });
    }
  } else {
    // Dev mode — log to console and return OTP in response
    console.log(`[Auth] ⚠️  DEV MODE — OTP for +91${mobile}: ${otp}`);
    console.log(`[Auth] Set MSG91_API_KEY in backend/.env to enable real SMS.`);
    return res.json({
      success: true,
      message: `OTP sent to +91-${mobile.slice(0, 3)}XXXXXXX${mobile.slice(-2)}`,
      devOtp: otp,  // Remove in production
    });
  }
});

// ─── POST /api/auth/verify-otp ───────────────────────────────────────────────
router.post("/verify-otp", (req, res) => {
  const { mobile, otp } = req.body;

  if (!mobile || !otp) {
    return res.status(400).json({ success: false, error: "Mobile number and OTP are required." });
  }

  const record = otpStore.get(mobile);

  if (!record) {
    return res.status(400).json({
      success: false,
      error: "No OTP found for this number. Please request a new one.",
    });
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(mobile);
    return res.status(400).json({ success: false, error: "OTP has expired. Please request a new one." });
  }

  if (record.otp !== String(otp).trim()) {
    return res.status(400).json({ success: false, error: "Incorrect OTP. Please try again." });
  }

  otpStore.delete(mobile);

  return res.json({
    success: true,
    message: "Login successful!",
    user: { name: record.name, mobile },
  });
});

module.exports = router;
