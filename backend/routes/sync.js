const express   = require("express");
const router     = express.Router();
const path       = require("path");
const { spawn }  = require("child_process");
const db         = require("../db/database");
const { getSyncStatus, runFullSync } = require("../sync/sync-service");

// GET /api/sync/status
router.get("/status", (req, res) => {
  try {
    const { inProgress, lastResult } = getSyncStatus();
    const lastLog = db.getLatestSyncLog();
    const sources = db.getDataSources();

    res.json({
      success: true,
      data: {
        inProgress,
        lastResult,
        lastLog,
        sources,
        nextScheduled: {
          daily: getNextCronDate(process.env.SYNC_CRON_DAILY || "0 2 * * *"),
          weekly: getNextCronDate(process.env.SYNC_CRON_WEEKLY || "0 3 * * 0"),
          monthly: getNextCronDate(process.env.SYNC_CRON_MONTHLY || "0 4 1 * *"),
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/sync/trigger - manually trigger a sync
router.post("/trigger", async (req, res) => {
  const { inProgress } = getSyncStatus();
  if (inProgress) {
    return res.json({ success: false, error: "Sync already in progress" });
  }

  // Respond immediately, run sync in background
  res.json({ success: true, message: "Sync triggered — check /api/sync/status for progress" });

  runFullSync().catch((err) => {
    console.error("[SyncRoute] Manual sync error:", err.message);
  });
});

// GET /api/sync/logs
router.get("/logs", (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const logs = db.getSyncLogs(limit);
    res.json({ success: true, data: logs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/sync/sources
router.get("/sources", (req, res) => {
  try {
    res.json({ success: true, data: db.getDataSources() });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Helper: get next occurrence of a cron expression (simple approximation)
function getNextCronDate(cronExpr) {
  try {
    const [min, hour, day, month, weekday] = cronExpr.split(" ");
    const now = new Date();
    const next = new Date(now);

    next.setSeconds(0);
    next.setMinutes(parseInt(min) || 0);
    next.setHours(parseInt(hour) || 0);

    if (next <= now) next.setDate(next.getDate() + 1);
    return next.toISOString();
  } catch {
    return null;
  }
}

// POST /api/sync/scrape — run Python scrapers
// Spawns 'python run_all.py' in scraper/ directory
router.post("/scrape", (req, res) => {
  const scraperDir = path.join(__dirname, "../../scraper");
  const source     = req.body?.source || null;    // optional: run single scraper
  const dryRun     = req.body?.dry_run === true;  // optional: dry-run mode

  const args = ["run_all.py"];
  if (source)  args.push("--source",  source);
  if (dryRun)  args.push("--dry-run");

  const python = spawn("python", args, {
    cwd:   scraperDir,
    shell: true,
  });

  let output = "";
  python.stdout.on("data", (d) => { output += d.toString(); });
  python.stderr.on("data", (d) => { output += d.toString(); });

  python.on("close", (code) => {
    console.log(`[SyncRoute] Python scraper exited with code ${code}`);
    console.log(output.slice(-2000));
  });

  python.on("error", (err) => {
    console.error(`[SyncRoute] Failed to spawn Python scraper: ${err.message}`);
  });

  // Respond immediately — scraper runs in background
  res.json({
    success: true,
    message: source
      ? `Scraper '${source}' started in background`
      : "All TN scrapers started in background",
    note: "Check scraper/output/ for JSON results, then trigger /api/sync/trigger to load into DB",
    dry_run: dryRun,
  });
});

// GET /api/sync/scraper-sources — list available Python scrapers
router.get("/scraper-sources", (_req, res) => {
  const sources = [
    { id: "tn_govt",        name: "Tamil Nadu Government Portal",        url: "https://www.tn.gov.in" },
    { id: "tn_esevai",      name: "Tamil Nadu e-Sevai Portal",            url: "https://www.tnesevai.tn.gov.in" },
    { id: "tn_open_data",   name: "TN Open Government Data Portal",       url: "https://tn.data.gov.in" },
    { id: "social_welfare", name: "Social Welfare & Women Empowerment",   url: "https://www.socialwelfare.tn.gov.in" },
    { id: "tn_agri",        name: "Agriculture Department",              url: "https://www.agri.tn.gov.in" },
    { id: "tn_health",      name: "Health & Family Welfare Dept",         url: "https://www.tnhealth.tn.gov.in" },
    { id: "tn_school_edu",  name: "School Education Department",          url: "https://www.schooleducation.tn.gov.in" },
    { id: "tn_bcmbc",       name: "BC, MBC & Minorities Welfare Dept",    url: "https://www.bcmbcmw.tn.gov.in" },
    { id: "tn_adi_dravidar",name: "Adi Dravidar & Tribal Welfare",         url: "https://www.adwelfare.tn.gov.in" },
    { id: "tn_nega",        name: "Tamil Nadu e-Governance Agency",        url: "https://www.tnega.tn.gov.in" },
  ];
  res.json({ success: true, data: sources });
});

module.exports = router;
