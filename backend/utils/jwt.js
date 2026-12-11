/**
 * Minimal HS256 JWT utility using Node.js built-in crypto.
 * Avoids external JWT dependencies while providing standard RFC 7519 tokens.
 */
const crypto = require("crypto");

const DEFAULT_JWT_EXPIRES_IN_SECONDS = 86400; // 24 hours

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

function getJwtSecret() {
  const envSecret = (process.env.JWT_SECRET || "").trim();
  const nodeEnv = (process.env.NODE_ENV || "").trim().toLowerCase();

  if (nodeEnv === "production") {
    if (!envSecret || envSecret.startsWith("dev_") || envSecret.startsWith("your_") || envSecret.length < 32) {
      throw new Error("JWT_SECRET must be set to a strong secret (at least 32 chars) in production.");
    }
    return envSecret;
  }

  return envSecret || "nalamconnect_local_development_jwt_secret_only";
}

function getJwtExpiresInSeconds() {
  const parsed = parseInt(process.env.JWT_EXPIRES_IN_SECONDS || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_JWT_EXPIRES_IN_SECONDS;
}

function signToken(payload, expiresInSeconds = getJwtExpiresInSeconds()) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: nowSec,
      exp: nowSec + expiresInSeconds,
    })
  );

  const signingInput = `${header}.${body}`;
  const signature = base64UrlEncode(
    crypto.createHmac("sha256", getJwtSecret()).update(signingInput).digest()
  );

  return `${signingInput}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") {
    throw new Error("Missing token");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed token");
  }

  const [headerPart, payloadPart, signaturePart] = parts;
  const signingInput = `${headerPart}.${payloadPart}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", getJwtSecret()).update(signingInput).digest()
  );

  const actualBuf = Buffer.from(signaturePart);
  const expectedBuf = Buffer.from(expectedSig);
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    throw new Error("Invalid token signature");
  }

  const header = JSON.parse(base64UrlDecode(headerPart));
  if (header.alg !== "HS256") {
    throw new Error("Unsupported token algorithm");
  }

  const payload = JSON.parse(base64UrlDecode(payloadPart));
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Token expired");
  }

  return payload;
}

module.exports = {
  signToken,
  verifyToken,
  getJwtExpiresInSeconds,
};
