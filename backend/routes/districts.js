const express = require("express");
const router = express.Router();
const db = require("../db/database");
const { DISTRICT_META, SERVICE_CENTERS } = require("../data/tn-service-centers");
const { scoreScheme } = require("../matching/eligibility-engine");

const DISTRICT_ZONES = {
  Chennai:        { zone: "Northern & Metro", tags: ["metro", "coastal", "industrial"] },
  Tiruvallur:     { zone: "Northern & Metro", tags: ["metro", "coastal", "industrial"] },
  Chengalpattu:   { zone: "Northern & Metro", tags: ["metro", "coastal", "industrial"] },
  Kanchipuram:    { zone: "Northern & Metro", tags: ["metro", "industrial", "weaving"] },
  Ranipet:        { zone: "Northern & Metro", tags: ["industrial", "rural"] },
  Vellore:        { zone: "Northern & Metro", tags: ["industrial", "education"] },
  Tirupathur:     { zone: "Northern & Metro", tags: ["hill_tribal", "rural"] },
  Tiruvannamalai: { zone: "Northern & Metro", tags: ["rural", "agri", "hill_tribal"] },
  Viluppuram:     { zone: "Northern & Metro", tags: ["coastal", "rural", "agri"] },
  Kallakurichi:   { zone: "Northern & Metro", tags: ["hill_tribal", "rural", "agri"] },
  Cuddalore:      { zone: "Cauvery Delta & East", tags: ["delta", "coastal", "agri"] },
  Mayiladuthurai: { zone: "Cauvery Delta & East", tags: ["delta", "coastal", "agri"] },
  Nagapattinam:   { zone: "Cauvery Delta & East", tags: ["delta", "coastal", "agri"] },
  Tiruvarur:      { zone: "Cauvery Delta & East", tags: ["delta", "agri"] },
  Thanjavur:      { zone: "Cauvery Delta & East", tags: ["delta", "agri", "education"] },
  Tiruchirappalli:{ zone: "Cauvery Delta & East", tags: ["delta", "education", "industrial"] },
  Ariyalur:       { zone: "Cauvery Delta & East", tags: ["delta", "rural", "agri"] },
  Perambalur:     { zone: "Cauvery Delta & East", tags: ["delta", "rural", "agri"] },
  Pudukkottai:    { zone: "Cauvery Delta & East", tags: ["coastal", "rural", "agri"] },
  Coimbatore:     { zone: "Western & Hills", tags: ["metro", "industrial", "education"] },
  Tiruppur:       { zone: "Western & Hills", tags: ["industrial", "weaving", "metro"] },
  Erode:          { zone: "Western & Hills", tags: ["industrial", "agri", "hill_tribal"] },
  Nilgiris:       { zone: "Western & Hills", tags: ["hill_tribal", "agri"] },
  Salem:          { zone: "Western & Hills", tags: ["industrial", "hill_tribal", "agri"] },
  Namakkal:       { zone: "Western & Hills", tags: ["agri", "hill_tribal", "industrial"] },
  Dharmapuri:     { zone: "Western & Hills", tags: ["hill_tribal", "agri", "rural"] },
  Krishnagiri:    { zone: "Western & Hills", tags: ["hill_tribal", "industrial", "agri"] },
  Karur:          { zone: "Western & Hills", tags: ["industrial", "weaving", "agri"] },
  Madurai:        { zone: "Southern Tamil Nadu", tags: ["metro", "education", "agri"] },
  Dindigul:       { zone: "Southern Tamil Nadu", tags: ["agri", "hill_tribal", "weaving"] },
  Theni:          { zone: "Southern Tamil Nadu", tags: ["agri", "hill_tribal"] },
  Sivaganga:      { zone: "Southern Tamil Nadu", tags: ["rural", "agri"] },
  Virudhunagar:   { zone: "Southern Tamil Nadu", tags: ["industrial", "agri", "rural"] },
  Ramanathapuram: { zone: "Southern Tamil Nadu", tags: ["coastal", "agri", "rural"] },
  Thoothukudi:    { zone: "Southern Tamil Nadu", tags: ["coastal", "industrial", "agri"] },
  Tirunelveli:    { zone: "Southern Tamil Nadu", tags: ["coastal", "education", "agri"] },
  Tenkasi:        { zone: "Southern Tamil Nadu", tags: ["agri", "hill_tribal", "rural"] },
  Kanyakumari:    { zone: "Southern Tamil Nadu", tags: ["coastal", "agri", "education"] },
};

const DEPARTMENT_SERVICES_BY_TAG = {
  delta: [
    { name: "TNAgriSNet Kuruvai / Samba Registration", department: "Agriculture Department", portal: "https://www.tnagrisnet.tn.gov.in/KaviaDP/scheme_register", desc: "Seed, drip irrigation & paddy crop package registration for delta farmers." },
  ],
  coastal: [
    { name: "Fishermen Welfare & Marine Subsidy Desk", department: "Fisheries Department", portal: "https://www.fisheries.tn.gov.in", desc: "Accident insurance, boat/net subsidies, and coastal livelihood support." },
  ],
  hill_tribal: [
    { name: "Tribal & Adi Dravidar Welfare Services", department: "Adi Dravidar & Tribal Welfare Dept", portal: "https://www.tntribalwelfare.tn.gov.in/", desc: "Tribal scholarships, community certificates, and housing patta assistance." },
  ],
  industrial: [
    { name: "MSME & Youth Startup Assistance (TANSIDCO / DIC)", department: "Industries & MSME Dept", portal: "https://www.tansim.com", desc: "Entrepreneur subsidies, artisan toolkits, and micro-enterprise credit." },
  ],
  metro: [
    { name: "Thozhi Working Women Hostels & Urban PMAY", department: "Social Welfare & Urban Housing", portal: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx", desc: "Working women hostel bookings and urban housing / street vendor support." },
  ],
};

function parseJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function getLocalRelevance(scheme, districtName, zoneInfo) {
  const tags = zoneInfo?.tags || [];
  const eligibility = parseJson(scheme.eligibility_structured, {});
  const text = `${scheme.name || ""} ${scheme.description || ""} ${scheme.eligibility_text || ""} ${scheme.sector || ""}`.toLowerCase();
  const distLower = districtName.toLowerCase();

  if (Array.isArray(eligibility.districts) && eligibility.districts.some((d) => d.toLowerCase() === distLower)) {
    return { isLocalPriority: true, localReason: `Specifically targeted at ${districtName} district` };
  }
  if (text.includes(distLower)) {
    return { isLocalPriority: true, localReason: `Mentions ${districtName} in official scheme coverage` };
  }
  if (tags.includes("delta") && /(kuruvai|samba|cauvery|delta|paddy|irrigation|agri|farmer)/.test(text)) {
    return { isLocalPriority: true, localReason: `Cauvery Delta agriculture priority for ${districtName}` };
  }
  if (tags.includes("coastal") && /(fisherm|marine|coastal|boat)/.test(text)) {
    return { isLocalPriority: true, localReason: `Coastal livelihood scheme relevant to ${districtName}` };
  }
  if (tags.includes("hill_tribal") && /(tribal|adi dravidar|sc\/st|sc\/sca\/st|hill|forest)/.test(text)) {
    return { isLocalPriority: true, localReason: `Hill / Tribal & ADW focus relevant to ${districtName}` };
  }
  if (tags.includes("metro") && /(working women|hostel|street vendor|svanidhi|urban|startup|msme|skill|mudhalvan)/.test(text)) {
    return { isLocalPriority: true, localReason: `Urban & employment priority in ${districtName}` };
  }
  if (tags.includes("rural") && /(rural|thai|panchayat|nregs|mgnregs|green house|kanavu illam|self sufficiency)/.test(text)) {
    return { isLocalPriority: true, localReason: `Rural development & housing priority in ${districtName}` };
  }
  if (String(scheme.source_portal || "").startsWith("tn")) {
    return { isLocalPriority: false, localReason: `Statewide Tamil Nadu scheme available in ${districtName}` };
  }
  return { isLocalPriority: false, localReason: `Central / National scheme accessible from ${districtName}` };
}

// GET /api/districts - list all 38 TN districts with coordinates & zone metadata
router.get("/", (_req, res) => {
  const districts = Object.entries(DISTRICT_META).map(([district, meta]) => {
    const zoneInfo = DISTRICT_ZONES[district] || { zone: "Tamil Nadu", tags: [] };
    const centersCount = SERVICE_CENTERS.filter((c) => c.district === district).length;
    return {
      district,
      lat: meta.lat,
      lng: meta.lng,
      nic: meta.nic,
      portalUrl: `https://${meta.nic}.nic.in/`,
      pincode: meta.pincode,
      locality: meta.locality,
      zone: zoneInfo.zone,
      tags: zoneInfo.tags,
      centersCount,
    };
  });
  return res.json({ success: true, total: districts.length, districts });
});

// GET or POST /api/districts/:district/explore - local schemes & department services for a district
function handleExploreDistrict(req, res) {
  const requested = decodeURIComponent(req.params.district || "").trim();
  const matchedName = Object.keys(DISTRICT_META).find((d) => d.toLowerCase() === requested.toLowerCase());
  if (!matchedName) {
    return res.status(404).json({ success: false, error: `District '${requested}' not found.` });
  }

  const meta = DISTRICT_META[matchedName];
  const zoneInfo = DISTRICT_ZONES[matchedName] || { zone: "Tamil Nadu", tags: [] };
  const userProfile = req.body?.profile || {};
  const profileWithDistrict = { ...userProfile, district: matchedName };

  const allActive = db.getSchemes({ activeOnly: true, latestOnly: true, limit: 200 });
  const enrichedSchemes = allActive
    .map((scheme) => {
      const evalRes = scoreScheme(scheme, profileWithDistrict);
      const local = getLocalRelevance(scheme, matchedName, zoneInfo);
      return {
        ...scheme,
        apply_url: scheme.application_url || scheme.official_url || null,
        required_documents: parseJson(scheme.required_documents, []),
        eligibility_structured: parseJson(scheme.eligibility_structured, {}),
        matchScore: evalRes.score,
        eligibilityStatus: evalRes.eligibilityStatus,
        eligibilitySummary: evalRes.eligibilitySummary,
        matchReasons: evalRes.reasons,
        missingCriteria: evalRes.missingCriteria,
        isLocalPriority: local.isLocalPriority,
        localReason: local.localReason,
      };
    })
    .sort((a, b) => {
      if (a.isLocalPriority !== b.isLocalPriority) return a.isLocalPriority ? -1 : 1;
      return (b.matchScore || 0) - (a.matchScore || 0);
    })
    .slice(0, 40);

  const centers = SERVICE_CENTERS.filter((c) => c.district === matchedName);

  const departmentServices = [
    {
      name: `${matchedName} District Official Portal`,
      department: "District Administration",
      portal: `https://${meta.nic}.nic.in/`,
      desc: "Official district announcements, collectorate circulars, and citizen services.",
    },
    {
      name: "e-Sevai Citizen Portal (Income, Community, Nativity)",
      department: "Tamil Nadu e-Governance Agency (TNeGA)",
      portal: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
      desc: `Apply online or visit ${matchedName} Arasu e-Sevai counters for revenue certificates & pensions.`,
    },
    {
      name: "Tamil Nadu State Scholarship Portal (TNSSP)",
      department: "Higher Education & Welfare Depts",
      portal: "https://ssp.tn.gov.in/",
      desc: "Apply for SC/ST/BC/MBC/Minority scholarships verified through district offices.",
    },
  ];

  const seenNames = new Set(departmentServices.map((s) => s.name));
  for (const tag of zoneInfo.tags) {
    for (const srv of DEPARTMENT_SERVICES_BY_TAG[tag] || []) {
      if (!seenNames.has(srv.name)) {
        seenNames.add(srv.name);
        departmentServices.push(srv);
      }
    }
  }

  return res.json({
    success: true,
    district: matchedName,
    meta: {
      ...meta,
      portalUrl: `https://${meta.nic}.nic.in/`,
    },
    zone: zoneInfo.zone,
    tags: zoneInfo.tags,
    localPriorityCount: enrichedSchemes.filter((s) => s.isLocalPriority).length,
    schemes: enrichedSchemes,
    departmentServices,
    centers,
  });
}

router.get("/:district/explore", handleExploreDistrict);
router.post("/:district/explore", handleExploreDistrict);

module.exports = router;
