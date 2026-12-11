/**
 * Collector Orchestrator — Tamil Nadu Edition
 * Runs TN Government portal collectors, aggregates results, and deduplicates.
 * Central government collectors (PM Kisan, myScheme, etc.) are disabled.
 */
const TNGovtCollector    = require("./tn-govt-collector");
const TNPortalsCollector = require("./tn-portals-collector");
const TNOpenDataCollector = require("./tn-open-data-collector");
const MySchemeCollector   = require("./myscheme-collector");
const PMKisanCollector    = require("./pmkisan-collector");
const ScholarshipsCollector = require("./scholarships-collector");
const ApiSetuCollector    = require("./api-setu-collector");
const { updateSourceStatus } = require("../db/database");

const COLLECTORS = [
  {
    id: "tn_govt",
    name: "Tamil Nadu Government Portal",
    enabled: process.env.ENABLE_TN_GOVT_COLLECTOR !== "false",
    Cls: TNGovtCollector,
  },
  {
    id: "tn_portals",
    name: "TN & India Official Welfare Portals (15 Sites)",
    enabled: process.env.ENABLE_TN_PORTALS_COLLECTOR !== "false",
    Cls: TNPortalsCollector,
    skipAggregateStatus: true,
  },
  {
    id: "tn_open_data",
    name: "Tamil Nadu Open Data Portal",
    enabled: process.env.ENABLE_TN_OPEN_DATA_COLLECTOR !== "false",
    Cls: TNOpenDataCollector,
  },
  {
    id: "myscheme",
    name: "myScheme Portal",
    enabled: process.env.ENABLE_MYSCHEME_COLLECTOR !== "false",
    Cls: MySchemeCollector,
  },
  {
    id: "pmkisan",
    name: "PM Kisan Portal",
    enabled: process.env.ENABLE_PMKISAN_COLLECTOR !== "false",
    Cls: PMKisanCollector,
  },
  {
    id: "scholarships",
    name: "National Scholarship Portal",
    enabled: process.env.ENABLE_SCHOLARSHIPS_COLLECTOR !== "false",
    Cls: ScholarshipsCollector,
  },
  {
    id: "apisetu",
    name: "API Setu Portal",
    enabled: process.env.ENABLE_APISETU_COLLECTOR !== "false",
    Cls: ApiSetuCollector,
  },
];

/**
 * Run all enabled TN collectors and return a deduplicated list of schemes.
 */
async function runAllCollectors() {
  console.log("\n🔍 Starting data collection from Tamil Nadu Government sources...\n");
  const allRaw = [];
  const results = {};

  for (const { id, name, enabled, Cls, skipAggregateStatus } of COLLECTORS) {
    if (!enabled) {
      console.log(`[Orchestrator] Skipping ${id} (disabled via env)`);
      if (!skipAggregateStatus) updateSourceStatus(id, "disabled", 0, null);
      results[id] = { status: "disabled", count: 0 };
      continue;
    }

    const collector = new Cls();
    const start     = Date.now();

    try {
      console.log(`[Orchestrator] Running ${name} (${id})...`);
      const schemes = await collector.collect();
      const elapsed = ((Date.now() - start) / 1000).toFixed(1);

      const valid = schemes.filter((s) => s && s.name && s.name.length > 3);
      allRaw.push(...valid);

      if (!skipAggregateStatus) updateSourceStatus(id, "ok", valid.length, null);
      results[id] = { status: "ok", count: valid.length, elapsed };
      console.log(`[Orchestrator] ✅ ${id}: ${valid.length} schemes in ${elapsed}s\n`);
    } catch (err) {
      const elapsed = ((Date.now() - start) / 1000).toFixed(1);
      if (!skipAggregateStatus) updateSourceStatus(id, "error", 0, err.message);
      results[id] = { status: "error", count: 0, error: err.message, elapsed };
      console.error(`[Orchestrator] ❌ ${id} failed in ${elapsed}s: ${err.message}\n`);
    }
  }

  // Deduplicate by scheme_id, then by name similarity
  const deduped = deduplicateSchemes(allRaw);
  console.log(
    `[Orchestrator] 📦 Total collected: ${allRaw.length} → ${deduped.length} after deduplication\n`
  );

  return { schemes: deduped, sourceResults: results };
}

/**
 * Deduplicate schemes by scheme_id (exact) and name (fuzzy).
 */
function deduplicateSchemes(schemes) {
  const byId   = new Map();
  const byName = new Map();

  for (const scheme of schemes) {
    // Exact ID dedup
    if (scheme.scheme_id && byId.has(scheme.scheme_id)) {
      if (schemeDataScore(scheme) > schemeDataScore(byId.get(scheme.scheme_id))) {
        byId.set(scheme.scheme_id, scheme);
      }
      continue;
    }

    // Fuzzy name dedup
    const nameKey = normalizeName(scheme.name);
    if (byName.has(nameKey)) {
      if (schemeDataScore(scheme) > schemeDataScore(byName.get(nameKey))) {
        byName.set(nameKey, scheme);
        if (scheme.scheme_id) byId.set(scheme.scheme_id, scheme);
      }
      continue;
    }

    byName.set(nameKey, scheme);
    if (scheme.scheme_id) byId.set(scheme.scheme_id, scheme);
  }

  return [...byName.values()];
}

function normalizeName(name) {
  return (name || "")
    .toLowerCase()
    .replace(/\b(kalaignar|chief minister|cm|tamil nadu|tn|scheme|thittam|welfare|for|and|of|the)\b/g, "")
    .replace(/[^a-z\u0B80-\u0BFF]/g, "")
    .trim();
}

function schemeDataScore(scheme) {
  let score = 0;
  if (scheme.description     && scheme.description.length > 50)     score += 3;
  if (scheme.eligibility_text && scheme.eligibility_text.length > 20) score += 2;
  if (scheme.benefits_text   && scheme.benefits_text.length > 10)   score += 2;
  if (scheme.required_documents && scheme.required_documents !== "[]") score += 1;
  if (scheme.official_url)   score += 1;
  if (scheme.application_url) score += 1;
  if (scheme.helpline)       score += 1;
  return score;
}

module.exports = { runAllCollectors };
