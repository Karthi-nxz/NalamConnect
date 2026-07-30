/**
 * Cron Scheduler
 * Manages scheduled sync runs:
 * - Daily (2 AM): Check for new/modified schemes
 * - Weekly (Sunday 3 AM): Full rebuild
 * - Monthly (1st 4 AM): Link validation + integrity
 */
const cron = require("node-cron");
const { runDailySync, runWeeklySync, runMonthlySync } = require("./sync-service");

const DAILY_CRON  = process.env.SYNC_CRON_DAILY  || "0 2 * * *";
const WEEKLY_CRON = process.env.SYNC_CRON_WEEKLY  || "0 3 * * 0";
const MONTHLY_CRON= process.env.SYNC_CRON_MONTHLY || "0 4 1 * *";

let schedulerRunning = false;

function startScheduler() {
  if (schedulerRunning) return;
  schedulerRunning = true;

  console.log("\n⏰ Scheduler initialized:");
  console.log(`   Daily sync:   ${DAILY_CRON}`);
  console.log(`   Weekly sync:  ${WEEKLY_CRON}`);
  console.log(`   Monthly sync: ${MONTHLY_CRON}\n`);

  cron.schedule(DAILY_CRON, async () => {
    console.log("\n⏰ [Scheduler] Triggering daily sync...");
    await runDailySync().catch((err) => console.error("[Scheduler] Daily sync error:", err));
  });

  cron.schedule(WEEKLY_CRON, async () => {
    console.log("\n⏰ [Scheduler] Triggering weekly full sync...");
    await runWeeklySync().catch((err) => console.error("[Scheduler] Weekly sync error:", err));
  });

  cron.schedule(MONTHLY_CRON, async () => {
    console.log("\n⏰ [Scheduler] Triggering monthly integrity check...");
    await runMonthlySync().catch((err) => console.error("[Scheduler] Monthly sync error:", err));
  });
}

function stopScheduler() {
  schedulerRunning = false;
}

module.exports = { startScheduler, stopScheduler };
