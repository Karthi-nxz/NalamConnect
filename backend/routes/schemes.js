const express = require("express");
const router = express.Router();
const db = require("../db/database");
const { matchSchemes } = require("../matching/eligibility-engine");

function parseJson(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

// GET /api/schemes - list with filters
router.get("/", (req, res) => {
  try {
    const { sector, search, limit = 50, offset = 0, active } = req.query;
    const schemes = db.getSchemes({
      sector: sector || null,
      search: search || null,
      limit: Math.min(parseInt(limit), 200),
      offset: parseInt(offset),
      activeOnly: active !== "false",
    });

    const parsed = schemes.map((s) => ({
      ...s,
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

// POST /api/schemes/match - eligibility matching
router.post("/match", (req, res) => {
  try {
    const { profile, sector, limit } = req.body;
    if (!profile) return res.status(400).json({ success: false, error: "profile is required" });

    const matched = matchSchemes(profile, { sector, limit: parseInt(limit) || 50 });

    const result = matched.map((s) => ({
      ...s,
      required_documents: parseJson(s.required_documents, []),
      eligibility_structured: parseJson(s.eligibility_structured, {}),
    }));

    res.json({ success: true, data: result, count: result.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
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
