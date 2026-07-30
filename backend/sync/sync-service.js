/**
 * Sync Service
 * Handles database synchronization: insert new, update modified, archive discontinued.
 * Generates notifications for significant changes.
 */
const { v4: uuidv4 } = require("uuid");
const {
  initDb, upsertScheme, archiveScheme, insertNotification,
  createSyncLog, updateSyncLog, getSchemes,
} = require("../db/database");
const { runAllCollectors } = require("../collectors");
const { runPipeline } = require("../processors/pipeline");

// Fields that trigger user notifications when changed
const NOTIFICATION_FIELDS = {
  eligibility_text: "Eligibility criteria updated",
  benefits_amount: "Benefit amount revised",
  required_documents: "Required documents updated",
  is_active: "Scheme status changed",
};

// Singleton sync state
let syncInProgress = false;
let lastSyncResult = null;

/**
 * Run the daily sync (check for new/modified schemes).
 */
async function runDailySync() {
  return runSync("daily", { skipAI: true });
}

/**
 * Run the weekly full sync (rebuild complete repository).
 */
async function runWeeklySync() {
  return runSync("weekly", { skipAI: false });
}

/**
 * Run the monthly integrity check (validate links and metadata).
 */
async function runMonthlySync() {
  return runSync("monthly", { skipAI: false, validateLinks: true });
}

/**
 * Run a full synchronization.
 */
async function runFullSync() {
  return runSync("manual", { skipAI: false });
}

/**
 * Core sync function.
 */
async function runSync(syncType = "manual", options = {}) {
  if (syncInProgress) {
    console.log("[SyncService] Sync already in progress, skipping.");
    return { status: "skipped", reason: "already running" };
  }

  syncInProgress = true;
  const logId = uuidv4();
  const startTime = Date.now();

  await initDb();
  createSyncLog(logId, "all-sources", syncType);
  console.log(`\n🔄 Starting ${syncType} sync (ID: ${logId})...\n`);

  const stats = {
    schemesFound: 0,
    schemesAdded: 0,
    schemesUpdated: 0,
    schemesArchived: 0,
    errors: [],
  };

  try {
    // Step 1: Collect from all sources
    const { schemes: rawSchemes, sourceResults } = await runAllCollectors();
    stats.schemesFound = rawSchemes.length;

    // Step 2: Process through pipeline
    const processedSchemes = await runPipeline(rawSchemes, { skipAI: options.skipAI });

    // Step 3: Sync to database
    console.log(`\n💾 Syncing ${processedSchemes.length} schemes to database...`);
    for (const scheme of processedSchemes) {
      try {
        const result = upsertScheme(scheme);

        if (result.action === "inserted") {
          stats.schemesAdded++;
          // Notify about new scheme
          insertNotification({
            notif_id: uuidv4(),
            scheme_id: scheme.scheme_id,
            type: "new_scheme",
            title: "New Scheme Available",
            message: `A new government scheme has been added: ${scheme.name}`,
          });
        } else if (result.action === "updated") {
          stats.schemesUpdated++;
          // Check for important field changes and notify
          for (const [field, notifTitle] of Object.entries(NOTIFICATION_FIELDS)) {
            if (result.changedFields && result.changedFields.includes(field)) {
              insertNotification({
                notif_id: uuidv4(),
                scheme_id: scheme.scheme_id,
                type: "scheme_updated",
                title: notifTitle,
                message: `${scheme.name}: ${notifTitle} on ${new Date().toLocaleDateString("en-IN")}. Please review your application.`,
              });
            }
          }
        }
      } catch (err) {
        stats.errors.push(`${scheme.name}: ${err.message}`);
      }
    }

    // Step 4: Archive schemes not seen in this sync (only for weekly/monthly)
    if (syncType === "weekly" || syncType === "monthly") {
      const archived = await archiveStaleSchemes(processedSchemes);
      stats.schemesArchived = archived;
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    updateSyncLog(logId, { ...stats, status: "success" });

    lastSyncResult = {
      logId,
      syncType,
      status: "success",
      elapsed,
      ...stats,
      completedAt: new Date().toISOString(),
      sourceResults,
    };

    console.log(`\n✅ ${syncType} sync complete in ${elapsed}s:`);
    console.log(`   Found: ${stats.schemesFound} | Added: ${stats.schemesAdded} | Updated: ${stats.schemesUpdated} | Archived: ${stats.schemesArchived}`);
    if (stats.errors.length) console.log(`   Errors: ${stats.errors.length}`);

    return lastSyncResult;
  } catch (err) {
    stats.errors.push(err.message);
    updateSyncLog(logId, { ...stats, status: "error" });

    lastSyncResult = {
      logId,
      syncType,
      status: "error",
      error: err.message,
      ...stats,
      completedAt: new Date().toISOString(),
    };

    console.error(`\n❌ Sync failed: ${err.message}`);
    return lastSyncResult;
  } finally {
    syncInProgress = false;
  }
}

/**
 * Archive schemes that were not returned by any collector in the latest sync.
 */
async function archiveStaleSchemes(currentSchemes) {
  const currentIds = new Set(currentSchemes.map((s) => s.scheme_id));
  const allActive = getSchemes({ activeOnly: true, limit: 1000 });
  let archived = 0;

  for (const existing of allActive) {
    // Don't archive manually-seeded schemes (no source_portal match)
    if (existing.source_portal === "manual") continue;
    if (!currentIds.has(existing.scheme_id)) {
      archiveScheme(existing.scheme_id);
      insertNotification({
        notif_id: uuidv4(),
        scheme_id: existing.scheme_id,
        type: "scheme_archived",
        title: "Scheme May Have Ended",
        message: `${existing.name} was not found in the latest government portal sync. It may have been discontinued or moved.`,
      });
      archived++;
    }
  }

  return archived;
}

function getSyncStatus() {
  return {
    inProgress: syncInProgress,
    lastResult: lastSyncResult,
  };
}

module.exports = { runDailySync, runWeeklySync, runMonthlySync, runFullSync, runSync, getSyncStatus };
