/**
 * Development Mode OTP Authentication Service
 *
 * - Strictly active only when NODE_ENV=development AND OTP_MODE=development.
 * - Uses Node's cryptographically secure PRNG (crypto.randomInt).
 * - Stores only salted HMAC-SHA256 hashes of OTPs in memory with expiry,
 *   resend cooldown, max verification attempts, and rate limiting.
 * - Designed with a provider abstraction so a real WhatsApp/SMS provider
 *   can be plugged in later without rewriting auth routes.
 */
const crypto = require("crypto");
const db = require("../db/database");
const { signToken, getJwtExpiresInSeconds } = require("../utils/jwt");

const otpStore = new Map();
const rateLimitStore = new Map();

const CLEANUP_INTERVAL_MS = 60 * 1000;

function parsePositiveNumber(rawValue, fallback) {
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parsePositiveInt(rawValue, fallback) {
  const parsed = parseInt(rawValue || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function getConfig() {
  return {
    nodeEnv: (process.env.NODE_ENV || "").trim().toLowerCase(),
    otpMode: (process.env.OTP_MODE || "").trim().toLowerCase(),
    expiryMinutes: parsePositiveNumber(process.env.OTP_EXPIRY_MINUTES, 5),
    resendCooldownSeconds: parsePositiveNumber(process.env.OTP_RESEND_COOLDOWN_SECONDS, 60),
    maxAttempts: parsePositiveInt(process.env.OTP_MAX_ATTEMPTS, 5),
    rateLimitWindowMinutes: parsePositiveInt(process.env.OTP_RATE_LIMIT_WINDOW_MINUTES, 15),
    sendLimitPerIp: parsePositiveInt(process.env.OTP_RATE_LIMIT_MAX_PER_IP, 20),
    sendLimitPerPhone: parsePositiveInt(process.env.OTP_RATE_LIMIT_MAX_PER_PHONE, 5),
    verifyLimitPerIp: parsePositiveInt(process.env.OTP_VERIFY_RATE_LIMIT_MAX_PER_IP, 30),
  };
}

/**
 * Strict production safeguard:
 * Development OTP only works when NODE_ENV=development AND OTP_MODE=development.
 * Production never silently falls back to development OTP.
 */
function getOtpRuntimeStatus() {
  const { nodeEnv, otpMode } = getConfig();

  if (nodeEnv === "production") {
    if (otpMode === "development") {
      return {
        allowed: false,
        statusCode: 503,
        code: "SECURITY_BLOCK_DEV_OTP_IN_PROD",
        error: "Development OTP mode is strictly disabled in production.",
      };
    }

    return {
      allowed: false,
      statusCode: 503,
      code: "NO_PROD_OTP_PROVIDER",
      error: "OTP delivery provider is not configured for production.",
    };
  }

  if (nodeEnv !== "development" || otpMode !== "development") {
    return {
      allowed: false,
      statusCode: 503,
      code: "DEV_OTP_NOT_ENABLED",
      error: "OTP service is unavailable. Set NODE_ENV=development and OTP_MODE=development.",
    };
  }

  return { allowed: true, mode: "development" };
}

function getOtpHashSecret() {
  const envSecret = (process.env.OTP_HASH_SECRET || "").trim();
  const { nodeEnv } = getConfig();

  if (nodeEnv === "production") {
    if (!envSecret || envSecret.startsWith("dev_") || envSecret.startsWith("your_")) {
      throw new Error("OTP_HASH_SECRET must be configured in production.");
    }
    return envSecret;
  }

  return envSecret || "nalamconnect_local_dev_otp_hash_secret_only";
}

function validatePhoneInput(rawCountryCode, rawMobile) {
  const countryCode = String(rawCountryCode || "+91").trim();
  if (!/^\+\d{1,4}$/.test(countryCode)) {
    return { valid: false, error: "Select a valid country code (e.g., +91)." };
  }

  const mobile = String(rawMobile || "").replace(/[\s\-()]/g, "").trim();

  if (countryCode === "+91") {
    if (!/^\d{10}$/.test(mobile)) {
      return { valid: false, error: "Enter a valid 10-digit mobile number." };
    }
  } else if (!/^\d{7,15}$/.test(mobile)) {
    return { valid: false, error: "Enter a valid mobile number (7 to 15 digits)." };
  }

  const totalDigits = countryCode.slice(1).length + mobile.length;
  if (totalDigits > 15) {
    return { valid: false, error: "Phone number exceeds maximum international length." };
  }

  const phoneE164 = `${countryCode}${mobile}`;
  const maskedPhone =
    mobile.length >= 5
      ? `${countryCode}-${mobile.slice(0, 3)}${"X".repeat(Math.max(mobile.length - 5, 2))}${mobile.slice(-2)}`
      : `${countryCode}-${mobile}`;

  return { valid: true, countryCode, mobile, phoneE164, maskedPhone };
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto
    .createHmac("sha256", getOtpHashSecret())
    .update(`${salt}:${otp}`)
    .digest("hex");
  return { salt, hash };
}

function verifyOtpHash(otp, salt, expectedHash) {
  const { hash } = hashOtp(otp, salt);
  const actualBuf = Buffer.from(hash, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function checkRateLimit(bucketKey, maxRequests, windowMs) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateLimitStore.get(bucketKey) || []).filter((ts) => ts > cutoff);

  if (timestamps.length >= maxRequests) {
    const oldestInWindow = timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestInWindow + windowMs - now) / 1000));
    rateLimitStore.set(bucketKey, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  rateLimitStore.set(bucketKey, timestamps);
  return { allowed: true };
}

/**
 * Provider abstraction for OTP delivery.
 * In development mode, prints OTP solely to the backend terminal.
 * Future WhatsApp integration can add a dedicated provider branch here.
 */
async function deliverOtp({ countryCode, mobile, otp, expiryMinutes }) {
  const { nodeEnv, otpMode } = getConfig();

  // Defense-in-depth: never print OTPs unless strictly in development mode
  if (nodeEnv !== "development" || otpMode !== "development") {
    throw new Error("Refusing to emit development OTP outside development mode.");
  }

  const expiresAtFormatted = new Date(Date.now() + expiryMinutes * 60 * 1000).toLocaleTimeString("en-IN", {
    hour12: false,
  });

  console.log("");
  console.log("============================================================");
  console.log("[DEV OTP ONLY - NOT SENT VIA WHATSAPP OR SMS]");
  console.log(`Phone     : ${countryCode} ${mobile}`);
  console.log(`OTP Code  : ${otp}`);
  console.log(`Expires   : ${expiryMinutes} minute(s) (at ${expiresAtFormatted})`);
  console.log("============================================================");
  console.log("");
}

async function requestOtp({ countryCode, mobile, name, isSignup, clientIp }) {
  const runtime = getOtpRuntimeStatus();
  if (!runtime.allowed) {
    if (runtime.code === "SECURITY_BLOCK_DEV_OTP_IN_PROD") {
      console.error("[Auth][SECURITY] Blocked OTP request: OTP_MODE=development is forbidden when NODE_ENV=production.");
    }
    return { ok: false, status: runtime.statusCode, body: { success: false, error: runtime.error } };
  }

  const phone = validatePhoneInput(countryCode, mobile);
  if (!phone.valid) {
    return { ok: false, status: 400, body: { success: false, error: phone.error } };
  }

  const cleanName = typeof name === "string" ? name.trim() : "";
  if (isSignup && cleanName.length < 2) {
    return {
      ok: false,
      status: 400,
      body: { success: false, error: "Please enter your full name (at least 2 characters)." },
    };
  }
  if (cleanName.length > 100) {
    return { ok: false, status: 400, body: { success: false, error: "Name must be 100 characters or fewer." } };
  }

  const config = getConfig();
  const existing = otpStore.get(phone.phoneE164);
  const now = Date.now();

  if (existing && now < existing.cooldownUntil) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.cooldownUntil - now) / 1000));
    return {
      ok: false,
      status: 429,
      retryAfterSeconds,
      body: {
        success: false,
        error: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
        retryAfterSeconds,
      },
    };
  }

  const windowMs = config.rateLimitWindowMinutes * 60 * 1000;
  const ipLimit = checkRateLimit(`send:ip:${clientIp || "unknown"}`, config.sendLimitPerIp, windowMs);
  if (!ipLimit.allowed) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: ipLimit.retryAfterSeconds,
      body: {
        success: false,
        error: `Too many OTP requests from this address. Try again in ${ipLimit.retryAfterSeconds}s.`,
        retryAfterSeconds: ipLimit.retryAfterSeconds,
      },
    };
  }

  const phoneLimit = checkRateLimit(`send:phone:${phone.phoneE164}`, config.sendLimitPerPhone, windowMs);
  if (!phoneLimit.allowed) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: phoneLimit.retryAfterSeconds,
      body: {
        success: false,
        error: `Too many OTP requests for this number. Try again in ${phoneLimit.retryAfterSeconds}s.`,
        retryAfterSeconds: phoneLimit.retryAfterSeconds,
      },
    };
  }

  const otp = generateSixDigitOtp();
  const { salt, hash } = hashOtp(otp);
  const expiresInMs = config.expiryMinutes * 60 * 1000;
  const cooldownMs = config.resendCooldownSeconds * 1000;

  otpStore.set(phone.phoneE164, {
    otpHash: hash,
    salt,
    expiresAt: now + expiresInMs,
    cooldownUntil: now + cooldownMs,
    attempts: 0,
    maxAttempts: config.maxAttempts,
    name: cleanName || null,
    countryCode: phone.countryCode,
    mobile: phone.mobile,
  });

  try {
    await deliverOtp({
      countryCode: phone.countryCode,
      mobile: phone.mobile,
      otp,
      expiryMinutes: config.expiryMinutes,
    });
  } catch (err) {
    otpStore.delete(phone.phoneE164);
    console.error("[Auth] Failed to process development OTP:", err.message);
    return {
      ok: false,
      status: 500,
      body: { success: false, error: "Failed to generate development OTP." },
    };
  }

  return {
    ok: true,
    status: 200,
    body: {
      success: true,
      message: `Development OTP generated for ${phone.maskedPhone}. Check the backend terminal (for testing only, not sent via WhatsApp/SMS).`,
      maskedPhone: phone.maskedPhone,
      expiresInSeconds: Math.round(config.expiryMinutes * 60),
      cooldownSeconds: Math.round(config.resendCooldownSeconds),
      mode: "development",
    },
  };
}

function verifyOtp({ countryCode, mobile, otp, name, clientIp }) {
  const runtime = getOtpRuntimeStatus();
  if (!runtime.allowed) {
    if (runtime.code === "SECURITY_BLOCK_DEV_OTP_IN_PROD") {
      console.error("[Auth][SECURITY] Blocked OTP verification: OTP_MODE=development is forbidden when NODE_ENV=production.");
    }
    return { ok: false, status: runtime.statusCode, body: { success: false, error: runtime.error } };
  }

  const config = getConfig();
  const windowMs = config.rateLimitWindowMinutes * 60 * 1000;
  const ipLimit = checkRateLimit(`verify:ip:${clientIp || "unknown"}`, config.verifyLimitPerIp, windowMs);
  if (!ipLimit.allowed) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: ipLimit.retryAfterSeconds,
      body: {
        success: false,
        error: `Too many verification attempts. Try again in ${ipLimit.retryAfterSeconds}s.`,
        retryAfterSeconds: ipLimit.retryAfterSeconds,
      },
    };
  }

  const phone = validatePhoneInput(countryCode, mobile);
  if (!phone.valid) {
    return { ok: false, status: 400, body: { success: false, error: phone.error } };
  }

  const cleanOtp = String(otp || "").trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, status: 400, body: { success: false, error: "Enter a valid 6-digit OTP." } };
  }

  const record = otpStore.get(phone.phoneE164);
  if (!record) {
    return {
      ok: false,
      status: 400,
      body: { success: false, error: "No active OTP found for this number. Please request a new one." },
    };
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(phone.phoneE164);
    return {
      ok: false,
      status: 400,
      body: { success: false, error: "OTP has expired. Please request a new one." },
    };
  }

  if (record.attempts >= record.maxAttempts) {
    otpStore.delete(phone.phoneE164);
    return {
      ok: false,
      status: 429,
      body: { success: false, error: "Maximum verification attempts exceeded. Please request a new OTP." },
    };
  }

  const isMatch = verifyOtpHash(cleanOtp, record.salt, record.otpHash);
  if (!isMatch) {
    record.attempts += 1;
    const remaining = record.maxAttempts - record.attempts;

    if (remaining <= 0) {
      otpStore.delete(phone.phoneE164);
      return {
        ok: false,
        status: 429,
        body: {
          success: false,
          error: "Maximum verification attempts exceeded. Please request a new OTP.",
          attemptsRemaining: 0,
        },
      };
    }

    return {
      ok: false,
      status: 400,
      body: {
        success: false,
        error: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
        attemptsRemaining: remaining,
      },
    };
  }

  // Invalidate OTP immediately upon successful verification to prevent reuse
  otpStore.delete(phone.phoneE164);

  const resolvedName = (typeof name === "string" && name.trim()) || record.name || null;
  const { user, isNewUser } = db.upsertAuthUser({
    countryCode: phone.countryCode,
    mobile: phone.mobile,
    phoneE164: phone.phoneE164,
    name: resolvedName,
  });

  const savedProfile = db.getUserProfile(user.user_id);
  const profileCompletion = db.getProfileCompletion(savedProfile);
  const displayName =
    user.name && user.name !== "User"
      ? user.name
      : savedProfile?.name || user.name || "User";

  const expiresIn = getJwtExpiresInSeconds();
  const token = signToken(
    {
      sub: user.user_id,
      mobile: user.mobile,
      country_code: user.country_code,
      phone: user.phone_e164,
      name: displayName,
    },
    expiresIn
  );

  return {
    ok: true,
    status: 200,
    body: {
      success: true,
      message: "Login successful!",
      token,
      expiresIn,
      isNewUser,
      profileCompleted: profileCompletion.isComplete,
      profileCompletion,
      user: {
        user_id: user.user_id,
        name: displayName,
        country_code: user.country_code,
        mobile: user.mobile,
        phone: user.phone_e164,
        is_verified: Boolean(user.is_verified),
      },
      profile: savedProfile || null,
    },
  };
}

function cleanupExpiredRecords() {
  const now = Date.now();
  for (const [key, record] of otpStore.entries()) {
    if (now > record.expiresAt) {
      otpStore.delete(key);
    }
  }

  const { rateLimitWindowMinutes } = getConfig();
  const cutoff = now - rateLimitWindowMinutes * 60 * 1000;
  for (const [key, timestamps] of rateLimitStore.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      rateLimitStore.delete(key);
    } else {
      rateLimitStore.set(key, active);
    }
  }
}

const cleanupTimer = setInterval(cleanupExpiredRecords, CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

module.exports = {
  getOtpRuntimeStatus,
  requestOtp,
  verifyOtp,
  cleanupExpiredRecords,
};
