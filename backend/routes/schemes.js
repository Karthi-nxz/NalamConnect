const express = require("express");
const router = express.Router();
const db = require("../db/database");
const { matchSchemes, scoreScheme } = require("../matching/eligibility-engine");
const { OFFICIAL_PORTAL_SOURCES } = require("../config/portal-sources");

function parseJson(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

// GET /api/schemes - list with filters (defaults to latest available active schemes)
router.get("/", (req, res) => {
  try {
    const { sector, search, source, source_portal, latest, limit = 100, offset = 0, active } = req.query;
    const schemes = db.getSchemes({
      sector: sector || null,
      search: search || null,
      sourcePortal: source || source_portal || null,
      latestOnly: latest !== "false",
      limit: Math.min(parseInt(limit) || 100, 500),
      offset: parseInt(offset) || 0,
      activeOnly: active !== "false",
    });

    const parsed = schemes.map((s) => ({
      ...s,
      apply_url: s.application_url || s.official_url || null,
      required_documents: parseJson(s.required_documents, []),
      eligibility_structured: parseJson(s.eligibility_structured, {}),
    }));

    res.json({ success: true, data: parsed, count: parsed.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/schemes/stats
router.get("/stats", (req, res) => {
  try {
    const stats = db.getSchemeStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

const CATEGORY_ALIASES = {
  Agriculture: ["farm", "farmer", "kisan", "crop", "kuruvai", "samba", "irrigation", "tractor", "fish"],
  Education: ["scholar", "student", "college", "school", "study", "laptop", "bicycle", "pudhumai", "pudhalvan"],
  Health: ["hospital", "medical", "insurance", "cmchis", "doctor", "maternity", "pregnant", "clinic"],
  Housing: ["home", "house", "awas", "illam", "patta", "shelter", "land"],
  "Women & Child": ["woman", "women", "girl", "magalir", "mahila", "marriage", "widow", "baby", "child"],
  "Social Security": ["pension", "old age", "senior", "widow", "disability", "destitute", "udid"],
  Employment: ["job", "skill", "training", "startup", "msme", "mudhalvan", "vendor", "loan", "self employment"],
  "Rural Development": ["village", "panchayat", "rural", "nregs", "mgnregs", "thai"],
};

function cleanSchemeDisplayName(rawName) {
  const s = String(rawName || "").trim();
  const m = s.match(/\{\{lang==['"]en['"]\?\s*['"]([^'"]+)['"]\s*:\s*['"][^'"]+['"]\}\}/i);
  return m ? m[1].trim() : s;
}

// GET /api/schemes/suggest?q=... - smart search suggestions for scheme names & categories
router.get("/suggest", (req, res) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const active = db.getSchemes({ activeOnly: true, latestOnly: true, limit: 300 });

    const sectorCounts = new Map();
    active.forEach((s) => {
      if (s.sector) {
        sectorCounts.set(s.sector, (sectorCounts.get(s.sector) || 0) + 1);
      }
    });

    const categories = Array.from(sectorCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .filter((cat) => {
        if (!q) return true;
        if (cat.name.toLowerCase().includes(q)) return true;
        const aliases = CATEGORY_ALIASES[cat.name] || [];
        return aliases.some((a) => a.includes(q) || q.includes(a));
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const scoredSchemes = active
      .map((s) => {
        const name = cleanSchemeDisplayName(s.name);
        const nameLower = name.toLowerCase();
        const sectorLower = String(s.sector || "").toLowerCase();
        const catLower = String(s.category || "").toLowerCase();
        const ministryLower = String(s.ministry || "").toLowerCase();
        const descLower = String(s.description || "").toLowerCase();

        if (!q) {
          return { scheme: s, cleanName: name, rank: 1 };
        }

        let rank = 0;
        if (nameLower.startsWith(q)) rank = 100;
        else if (nameLower.includes(q)) rank = 80;
        else if (sectorLower.includes(q) || catLower.includes(q)) rank = 55;
        else if (ministryLower.includes(q)) rank = 40;
        else if (descLower.includes(q)) rank = 25;

        return { scheme: s, cleanName: name, rank };
      })
      .filter((item) => item.rank > 0)
      .sort((a, b) => b.rank - a.rank || a.cleanName.localeCompare(b.cleanName))
      .slice(0, 8)
      .map(({ scheme: s, cleanName }) => ({
        scheme_id: s.scheme_id,
        name: cleanName,
        sector: s.sector || s.category || "General",
        category: s.category || s.sector || "General",
        ministry: s.ministry || "",
        benefits_amount: s.benefits_amount || "",
      }));

    res.json({
      success: true,
      query: q,
      categories,
      schemes: scoredSchemes,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/schemes/sectors
router.get("/sectors", (req, res) => {
  try {
    const sectors = db.all("SELECT DISTINCT sector FROM schemes WHERE is_active = 1 ORDER BY sector");
    const sectorList = sectors.map((r) => r.sector).filter(Boolean);
    res.json({ success: true, data: ["All", ...sectorList] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/schemes/sources - official portals with live latest scheme counts
router.get("/sources", (_req, res) => {
  try {
    const dbSources = db.getDataSources();
    const dbMap = new Map(dbSources.map((s) => [s.source_id, s]));
    const latestSchemes = db.getSchemes({ activeOnly: true, latestOnly: true, limit: 1000 });
    const countMap = new Map();
    latestSchemes.forEach((s) => {
      countMap.set(s.source_portal, (countMap.get(s.source_portal) || 0) + 1);
    });

    const portals = OFFICIAL_PORTAL_SOURCES.map((portal) => {
      const dbRow = dbMap.get(portal.source_id) || {};
      return {
        source_id: portal.source_id,
        name: portal.name,
        url: portal.url,
        type: portal.type,
        status: dbRow.status || "unknown",
        schemes_count: countMap.get(portal.source_id) || dbRow.schemes_count || 0,
        last_success_at: dbRow.last_success_at || null,
      };
    });

    res.json({ success: true, data: portals });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/schemes/match - eligibility matching
router.post("/match", (req, res) => {
  try {
    const { profile, sector, search, source, source_portal, limit } = req.body;
    if (!profile) return res.status(400).json({ success: false, error: "profile is required" });

    let matched = matchSchemes(profile, { sector, limit: parseInt(limit) || 200 });
    const sourceFilter = source || source_portal;
    if (sourceFilter && sourceFilter !== "All") {
      matched = matched.filter((s) => s.source_portal === sourceFilter);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      matched = matched.filter((s) =>
        (s.name || "").toLowerCase().includes(q) ||
        (s.ministry || "").toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q)
      );
    }

    const result = matched.map((s) => ({
      ...s,
      apply_url: s.application_url || s.official_url || null,
      required_documents: parseJson(s.required_documents, []),
      eligibility_structured: parseJson(s.eligibility_structured, {}),
    }));

    res.json({ success: true, data: result, count: result.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/schemes/:id/check-eligibility - detailed eligibility check for a single scheme
router.post("/:id/check-eligibility", (req, res) => {
  try {
    const scheme = db.getSchemeById(req.params.id);
    if (!scheme) return res.status(404).json({ success: false, error: "Scheme not found" });

    const profile = req.body?.profile || {};
    const evaluation = scoreScheme(scheme, profile);
    return res.json({
      success: true,
      scheme_id: scheme.scheme_id,
      scheme_name: scheme.name,
      ...evaluation,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/schemes/:id  (must be after /stats and /sectors)
router.get("/:id", (req, res) => {
  try {
    const scheme = db.getSchemeById(req.params.id);
    if (!scheme) return res.status(404).json({ success: false, error: "Scheme not found" });

    res.json({
      success: true,
      data: {
        ...scheme,
        required_documents: parseJson(scheme.required_documents, []),
        eligibility_structured: parseJson(scheme.eligibility_structured, {}),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
