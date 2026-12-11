require("dotenv").config();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"; // Bypass self-signed SSL errors from government websites

const express = require("express");
const cors = require("cors");
const path = require("path");

const { initDb } = require("./db/database");
const { startScheduler } = require("./sync/scheduler");
const { getOtpRuntimeStatus } = require("./services/otp-service");

const schemesRouter = require("./routes/schemes");
const syncRouter = require("./routes/sync");
const notificationsRouter = require("./routes/notifications");
const applicationsRouter = require("./routes/applications");
const chatRouter = require("./routes/chat");
const profileRouter = require("./routes/profile");
const voiceRouter = require("./routes/voice");
const authRouter = require("./routes/auth");
const centersRouter = require("./routes/centers");
const calendarRouter = require("./routes/calendar");
const districtsRouter = require("./routes/districts");

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
  origin: [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
  ],
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json());

// Request logger (dev mode)
if (process.env.NODE_ENV !== "production") {
  app.use((req, _res, next) => {
    console.log(`${new Date().toISOString().slice(11, 19)} ${req.method} ${req.path}`);
    next();
  });
}

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/schemes", schemesRouter);
app.use("/api/sync", syncRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/profile", profileRouter);
app.use("/api/voice", voiceRouter);
app.use("/api/auth", authRouter);
app.use("/api/centers", centersRouter);
app.use("/api/calendar", calendarRouter);
app.use("/api/districts", districtsRouter);
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "Nalam Connect Data Sync Service",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: `Route ${req.method} ${req.path} not found` });
});

// ─── Error Handler ────────────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("[Server] Unhandled error:", err);
  res.status(500).json({ success: false, error: "Internal server error" });
});

// ─── Startup ──────────────────────────────────────────────────────────────────
async function start() {
  try {
    // Initialize database (creates schema if not exists)
    console.log("📦 Initializing database...");
    await initDb();
    console.log("   ✅ Database ready\n");

    // Validate OTP runtime mode safeguard at startup
    const otpStatus = getOtpRuntimeStatus();
    if (!otpStatus.allowed) {
      if (otpStatus.code === "SECURITY_BLOCK_DEV_OTP_IN_PROD") {
        console.error("❌ [SECURITY] OTP_MODE=development is forbidden when NODE_ENV=production. Development OTP is disabled.");
      } else {
        console.warn(`⚠️  [Auth] ${otpStatus.error}`);
      }
    }

    // Start the HTTP server
    app.listen(PORT, () => {
      console.log(`\n🚀 Nalam Connect Server running on http://localhost:${PORT}`);
      console.log(`   Health: http://localhost:${PORT}/api/health`);
      console.log(`   Schemes: http://localhost:${PORT}/api/schemes`);
      console.log(`   Sync: http://localhost:${PORT}/api/sync/status`);
      if (otpStatus.allowed) {
        console.log("   Auth: Development OTP mode active (OTPs printed in this terminal only)");
      }
      console.log("");
    });

    // Start cron scheduler
    startScheduler();

    console.log("💡 Tip: Run 'npm run seed' in the backend directory to populate initial scheme data.");
  } catch (err) {
    console.error("❌ Failed to start server:", err);
    process.exit(1);
  }
}

start();
