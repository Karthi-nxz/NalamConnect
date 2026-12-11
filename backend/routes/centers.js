const express = require("express");
const fetch = require("node-fetch");
const router = express.Router();

const {
  DISTRICT_META,
  SERVICE_CENTERS,
  haversineKm,
  findNearestDistrict,
} = require("../data/tn-service-centers");

function classifyOsmCenter(tags = {}) {
  const name = (tags.name || tags["name:en"] || "").toLowerCase();
  if (/e-?sevai|esevai|csc|common service|tnega/.test(name)) {
    return { type: "esevai", typeLabel: "e-Sevai Center" };
  }
  if (/welfare|social|adi dravidar|backward|disabled|women|child/.test(name)) {
    return { type: "welfare_office", typeLabel: "Welfare Dept Office" };
  }
  return { type: "district_office", typeLabel: "District Office" };
}

const osmCache = new Map();
const OSM_CACHE_TTL_MS = 15 * 60 * 1000;

async function fetchLiveOsmCenters(lat, lng, nearestDistrict) {
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = osmCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < OSM_CACHE_TTL_MS) {
    return cached.items.map((c) => ({
      ...c,
      distanceKm: haversineKm(lat, lng, c.lat, c.lng),
    }));
  }

  const query = `
    [out:json][timeout:4];
    (
      node["office"="government"](around:15000,${lat},${lng});
      way["office"="government"](around:15000,${lat},${lng});
      node["amenity"="townhall"](around:15000,${lat},${lng});
      node["name"~"e-?sevai|esevai|tnega|collectorate|taluk office|welfare",i](around:15000,${lat},${lng});
    );
    out center 35;
  `;

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      timeout: 4500,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const elements = Array.isArray(data?.elements) ? data.elements : [];

    const items = elements
      .map((el) => {
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        const name = el.tags?.name || el.tags?.["name:en"];
        if (!name || !Number.isFinite(elLat) || !Number.isFinite(elLng)) return null;

        const cls = classifyOsmCenter(el.tags);
        const addrParts = [
          el.tags?.["addr:housenumber"],
          el.tags?.["addr:street"],
          el.tags?.["addr:suburb"],
          el.tags?.["addr:city"] || nearestDistrict,
          el.tags?.["addr:postcode"],
        ].filter(Boolean);

        return {
          id: `osm-${el.type}-${el.id}`,
          name,
          type: cls.type,
          typeLabel: cls.typeLabel,
          district: el.tags?.["addr:district"] || nearestDistrict || "Tamil Nadu",
          taluk: el.tags?.["addr:suburb"] || "",
          address: addrParts.length ? addrParts.join(", ") : `${nearestDistrict || "Tamil Nadu"} (OpenStreetMap)`,
          pincode: el.tags?.["addr:postcode"] || "",
          lat: elLat,
          lng: elLng,
          hours: el.tags?.opening_hours || "Mon–Fri, 10:00 AM – 5:45 PM",
          phone: el.tags?.phone || el.tags?.["contact:phone"] || "1100",
          portalUrl:
            cls.type === "esevai"
              ? "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx"
              : "https://www.tn.gov.in/",
          services: ["Citizen Services", "Government Verification", "Welfare Assistance"],
          source: "OpenStreetMap",
          distanceKm: haversineKm(lat, lng, elLat, elLng),
        };
      })
      .filter(Boolean);
    osmCache.set(cacheKey, { ts: Date.now(), items });
    return items;
  } catch {
    return [];
  }
}

function filterAndSortCenters({ district, type, search, lat, lng, extraCenters = [], limit = 300 }) {
  const hasGps = Number.isFinite(lat) && Number.isFinite(lng);
  const districtClean = (district || "").trim();
  const typeClean = (type || "all").trim().toLowerCase();
  const searchClean = (search || "").trim().toLowerCase();

  const refCoords = hasGps
    ? { lat, lng }
    : districtClean && DISTRICT_META[districtClean]
    ? { lat: DISTRICT_META[districtClean].lat, lng: DISTRICT_META[districtClean].lng }
    : null;

  const merged = [...SERVICE_CENTERS];
  const seenNames = new Set(merged.map((c) => `${c.name.toLowerCase()}::${c.district.toLowerCase()}`));
  for (const extra of extraCenters) {
    const key = `${extra.name.toLowerCase()}::${(extra.district || "").toLowerCase()}`;
    if (!seenNames.has(key)) {
      seenNames.add(key);
      merged.push(extra);
    }
  }

  let results = merged.map((c) => ({
    ...c,
    distanceKm: refCoords ? haversineKm(refCoords.lat, refCoords.lng, c.lat, c.lng) : null,
  }));

  if (districtClean && districtClean !== "All" && !hasGps) {
    results = results.filter((c) => c.district.toLowerCase() === districtClean.toLowerCase());
  } else if (districtClean && districtClean !== "All" && hasGps) {
    // When GPS is active and user also picked a district explicitly, keep nearest across TN or filter if requested
    results = results.filter(
      (c) => c.district.toLowerCase() === districtClean.toLowerCase() || (c.distanceKm !== null && c.distanceKm <= 25)
    );
  }

  if (typeClean && typeClean !== "all") {
    results = results.filter((c) => c.type === typeClean);
  }

  if (searchClean) {
    results = results.filter((c) => {
      const hay = [
        c.name,
        c.typeLabel,
        c.department,
        c.district,
        c.taluk,
        c.address,
        c.pincode,
        ...(c.services || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(searchClean);
    });
  }

  if (refCoords) {
    results.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  const maxLimit = Math.min(Math.max(Number(limit) || 300, 1), 1000);
  return {
    totalAvailable: results.length,
    centers: results.slice(0, maxLimit),
  };
}

async function handleCentersQuery(req, res) {
  try {
    const { district, type = "all", search = "", lat, lng, limit } = req.query;
    const defaultLimit = district && district !== "All" ? 500 : 300;
    const effectiveLimit = limit !== undefined && limit !== "" ? Number(limit) : defaultLimit;
    const parsedLat = lat !== undefined && lat !== "" ? Number(lat) : NaN;
    const parsedLng = lng !== undefined && lng !== "" ? Number(lng) : NaN;
    const hasGps = Number.isFinite(parsedLat) && Number.isFinite(parsedLng);

    const nearestDistrict = hasGps ? findNearestDistrict(parsedLat, parsedLng) : null;
    const extraCenters = hasGps ? await fetchLiveOsmCenters(parsedLat, parsedLng, nearestDistrict) : [];

    const { totalAvailable, centers } = filterAndSortCenters({
      district,
      type,
      search,
      lat: parsedLat,
      lng: parsedLng,
      extraCenters,
      limit: effectiveLimit,
    });

    const districtCenter =
      district && DISTRICT_META[district]
        ? { district, lat: DISTRICT_META[district].lat, lng: DISTRICT_META[district].lng }
        : nearestDistrict && DISTRICT_META[nearestDistrict]
        ? { district: nearestDistrict, lat: DISTRICT_META[nearestDistrict].lat, lng: DISTRICT_META[nearestDistrict].lng }
        : null;

    return res.json({
      success: true,
      total: centers.length,
      totalAvailable,
      nearestDistrict,
      districtCenter,
      centers,
    });
  } catch (err) {
    console.error("[Centers] Error loading nearby centers:", err);
    return res.status(500).json({ success: false, error: "Failed to load government service centers." });
  }
}

router.get("/", handleCentersQuery);
router.get("/nearby", handleCentersQuery);

module.exports = router;
