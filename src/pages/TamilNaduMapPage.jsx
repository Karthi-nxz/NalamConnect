import { useState, useEffect } from "react";
import { colors, styles } from "../constants";
import { fetchAllDistricts, exploreDistrict } from "../api/districts-api";

// Geographic bounds & simplified real boundary coordinates (lat, lng) for Tamil Nadu
const MIN_LAT = 7.95;
const MAX_LAT = 13.60;
const MIN_LNG = 76.10;
const MAX_LNG = 80.55;
const SVG_W = 460;
const SVG_H = 560;

const TN_BOUNDARY_COORDS = [
  [13.45, 80.32], [13.09, 80.29], [12.62, 80.20], [12.15, 79.95], [11.75, 79.79],
  [11.20, 79.84], [10.77, 79.86], [10.28, 79.88], [9.95, 79.22], [9.28, 79.32],
  [9.22, 78.88], [8.76, 78.16], [8.48, 78.13], [8.15, 77.78], [8.08, 77.55],
  [8.28, 77.18], [8.60, 77.22], [8.96, 77.20], [9.45, 77.26], [9.85, 77.22],
  [10.22, 77.20], [10.55, 76.92], [10.98, 76.72], [11.42, 76.40], [11.66, 76.55],
  [11.78, 77.08], [12.02, 77.62], [12.48, 77.72], [12.74, 77.78], [12.82, 78.22],
  [12.62, 78.58], [13.05, 78.92], [13.22, 79.35], [13.36, 79.78], [13.45, 80.32],
];

function projectPoint(lat, lng) {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * (SVG_W - 60) + 30;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * (SVG_H - 60) + 30;
  return { x, y };
}

const ZONE_OPTIONS = [
  "All Zones",
  "Northern & Metro",
  "Cauvery Delta & East",
  "Western & Hills",
  "Southern Tamil Nadu",
];

const ZONE_COLORS = {
  "Northern & Metro": "#1A3C7A",
  "Cauvery Delta & East": "#1B7A4A",
  "Western & Hills": "#7C3AED",
  "Southern Tamil Nadu": "#D97706",
};

const TAG_LABELS = {
  metro: "Metro & Urban",
  coastal: "Coastal & Fisheries",
  delta: "Cauvery Delta",
  agri: "Agriculture",
  hill_tribal: "Hill & Tribal",
  industrial: "Industrial / MSME",
  weaving: "Handloom & Weaving",
  education: "Education Hub",
  rural: "Rural Development",
};

// Keep labels readable on dense clusters by offsetting selected nearby districts
const LABEL_OFFSETS = {
  Chennai: { dx: 8, dy: -6, anchor: "start" },
  Tiruvallur: { dx: -8, dy: -8, anchor: "end" },
  Chengalpattu: { dx: 8, dy: 10, anchor: "start" },
  Kanchipuram: { dx: -8, dy: 8, anchor: "end" },
  Ranipet: { dx: -6, dy: -8, anchor: "end" },
  Vellore: { dx: 0, dy: -10, anchor: "middle" },
  Tirupathur: { dx: -8, dy: 4, anchor: "end" },
  Mayiladuthurai: { dx: 8, dy: -4, anchor: "start" },
  Nagapattinam: { dx: 8, dy: 6, anchor: "start" },
  Tiruvarur: { dx: 8, dy: 12, anchor: "start" },
  Perambalur: { dx: -8, dy: -6, anchor: "end" },
  Ariyalur: { dx: 8, dy: -6, anchor: "start" },
};

export default function TamilNaduMapPage({ profile, setPage, accessibilityMode = false }) {
  const [districts, setDistricts] = useState([]);
  const [selectedDistrict, setSelectedDistrict] = useState(profile?.district || "Chennai");
  const [hoveredDistrict, setHoveredDistrict] = useState(null);
  const [zoneFilter, setZoneFilter] = useState("All Zones");
  const [districtData, setDistrictData] = useState(null);
  const [activeTab, setActiveTab] = useState("schemes");
  const [localOnly, setLocalOnly] = useState(false);
  const [loadingMap, setLoadingMap] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAllDistricts()
      .then((list) => setDistricts(list))
      .catch((err) => setError(err.message || "Failed to load districts"))
      .finally(() => setLoadingMap(false));
  }, []);

  useEffect(() => {
    if (profile?.district && !selectedDistrict) {
      setSelectedDistrict(profile.district);
    }
  }, [profile?.district]);

  useEffect(() => {
    if (!selectedDistrict) return;
    let cancelled = false;
    setLoadingDetail(true);
    setError("");

    exploreDistrict(selectedDistrict, profile || {})
      .then((data) => {
        if (!cancelled) setDistrictData(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load district schemes.");
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDistrict, profile]);

  const outlinePath = TN_BOUNDARY_COORDS.map((coord, idx) => {
    const { x, y } = projectPoint(coord[0], coord[1]);
    return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ") + " Z";

  const visibleSchemes = (districtData?.schemes || []).filter((s) => !localOnly || s.isLocalPriority);

  return (
    <div style={{ ...styles.page, maxWidth: 1180 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 18 }}>
        <div>
          <span style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>
            38 Districts Interactive Explorer
          </span>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: colors.indigo, margin: "8px 0 4px" }}>
            🗺️ Interactive Tamil Nadu Scheme Map
          </h1>
          <p style={{ fontSize: 14, color: colors.textSecondary, margin: 0 }}>
            Select any district on the Tamil Nadu map to discover local priority schemes, department services, and district offices.
          </p>
        </div>

        {/* Accessible District Dropdown */}
        <div style={{ minWidth: 240 }}>
          <label htmlFor="tn-map-district-select" style={{ ...styles.label, marginBottom: 4 }}>
            Quick District Selector
          </label>
          <select
            id="tn-map-district-select"
            style={styles.select}
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
          >
            {districts.length > 0
              ? districts.map((d) => (
                  <option key={d.district} value={d.district}>
                    {d.district} ({d.zone})
                  </option>
                ))
              : <option value={selectedDistrict}>{selectedDistrict}</option>}
          </select>
        </div>
      </div>

      {/* Zone Filter Pills */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
        {ZONE_OPTIONS.map((z) => {
          const active = zoneFilter === z;
          const dotColor = ZONE_COLORS[z] || colors.indigo;
          return (
            <button
              key={z}
              type="button"
              aria-pressed={active}
              onClick={() => setZoneFilter(z)}
              style={{
                ...styles.langPill(active),
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              {z !== "All Zones" && (
                <span style={{ width: 9, height: 9, borderRadius: "50%", background: dotColor, display: "inline-block" }} />
              )}
              <span>{z}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div style={{ ...styles.card, borderColor: colors.danger, color: colors.danger, fontSize: 13 }}>
          ⚠️ {error}
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div style={{ display: "grid", gridTemplateColumns: "470px 1fr", gap: 22, alignItems: "start" }}>
        {/* Left: Interactive SVG Map of Tamil Nadu */}
        <div style={{ ...styles.card, padding: 16, marginBottom: 0, position: "sticky", top: 70 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: colors.indigo }}>
              Click a district pin ({districts.length || 38} districts)
            </span>
            {profile?.district && (
              <span style={{ fontSize: 11, fontWeight: 700, color: colors.saffron }}>
                ★ Your Profile: {profile.district}
              </span>
            )}
          </div>

          <div style={{
            position: "relative",
            background: "linear-gradient(180deg, #F0F6FF 0%, #F8FAFC 100%)",
            borderRadius: 12,
            border: `1px solid ${colors.border}`,
            overflow: "hidden",
          }}>
            {loadingMap ? (
              <div style={{ padding: "120px 20px", textAlign: "center", color: colors.textMuted }}>
                Loading Tamil Nadu map…
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                role="img"
                aria-label="Interactive map of Tamil Nadu with 38 clickable districts"
                style={{ width: "100%", height: "auto", display: "block" }}
              >
                {/* Bay of Bengal label */}
                <text x="365" y="340" fontSize="10" fill="#7B96C8" fontStyle="italic" textAnchor="middle">
                  Bay of Bengal
                </text>
                <text x="330" y="515" fontSize="9" fill="#7B96C8" fontStyle="italic" textAnchor="middle">
                  Indian Ocean
                </text>

                {/* Tamil Nadu Outline */}
                <path
                  d={outlinePath}
                  fill="#FFFDF8"
                  stroke="#1A3C7A"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />

                {/* District Markers */}
                {districts.map((d) => {
                  const { x, y } = projectPoint(d.lat, d.lng);
                  const isSelected = d.district === selectedDistrict;
                  const isHovered = d.district === hoveredDistrict;
                  const isUserDistrict = profile?.district === d.district;
                  const inZone = zoneFilter === "All Zones" || d.zone === zoneFilter;
                  const zoneColor = ZONE_COLORS[d.zone] || colors.indigo;
                  const offset = LABEL_OFFSETS[d.district] || { dx: 0, dy: -9, anchor: "middle" };

                  return (
                    <g
                      key={d.district}
                      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                      style={{ cursor: "pointer", opacity: inZone ? 1 : 0.25 }}
                      onClick={() => setSelectedDistrict(d.district)}
                      onMouseEnter={() => setHoveredDistrict(d.district)}
                      onMouseLeave={() => setHoveredDistrict(null)}
                      tabIndex={0}
                      role="button"
                      aria-label={`Select ${d.district} district (${d.zone})`}
                      aria-pressed={isSelected}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedDistrict(d.district);
                        }
                      }}
                    >
                      {isSelected && (
                        <circle r="13" fill="rgba(255, 107, 0, 0.22)" stroke="#FF6B00" strokeWidth="1.5" />
                      )}
                      <circle
                        r={isSelected ? 7.5 : isHovered ? 6.5 : 5}
                        fill={isSelected ? "#FF6B00" : isUserDistrict ? "#1B7A4A" : zoneColor}
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                      />
                      {(isSelected || isHovered || isUserDistrict || zoneFilter !== "All Zones") && (
                        <text
                          x={offset.dx}
                          y={offset.dy}
                          textAnchor={offset.anchor}
                          fontSize={isSelected ? "11" : "9.5"}
                          fontWeight={isSelected ? "800" : "700"}
                          fill={isSelected ? "#FF6B00" : "#1A3C7A"}
                          paintOrder="stroke"
                          stroke="#FFFFFF"
                          strokeWidth="3"
                        >
                          {d.district}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Hover Status Bar */}
            <div style={{
              padding: "8px 12px",
              borderTop: `1px solid ${colors.border}`,
              background: colors.white,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 12,
              color: colors.textSecondary,
            }}>
              <span>
                {hoveredDistrict
                  ? `Hovering: ${hoveredDistrict}`
                  : `Selected: ${selectedDistrict}`}
              </span>
              <span style={{ color: colors.textMuted, fontSize: 11 }}>
                Click any dot to explore
              </span>
            </div>
          </div>
        </div>

        {/* Right: District Explorer Panel */}
        <div>
          {districtData && (
            <div style={{
              ...styles.card,
              background: `linear-gradient(135deg, ${colors.indigo} 0%, #2A5298 100%)`,
              color: "#fff",
              border: "none",
              padding: "18px 22px",
              marginBottom: 16,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 1, color: colors.saffronMid, fontWeight: 700 }}>
                    {districtData.zone}
                  </div>
                  <h2 style={{ margin: "4px 0 6px", fontSize: 24, fontWeight: 800, color: "#fff" }}>
                    {districtData.district} District
                  </h2>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.85)", marginBottom: 10 }}>
                    Collectorate: {districtData.meta?.locality} ({districtData.meta?.pincode})
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {(districtData.tags || []).map((tag) => (
                      <span
                        key={tag}
                        style={{
                          padding: "3px 9px",
                          borderRadius: 14,
                          fontSize: 11,
                          fontWeight: 700,
                          background: "rgba(255,255,255,0.16)",
                          color: "#fff",
                        }}
                      >
                        {TAG_LABELS[tag] || tag}
                      </span>
                    ))}
                  </div>
                </div>

                {districtData.meta?.portalUrl && (
                  <a
                    href={districtData.meta.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      ...styles.btnPrimary,
                      textDecoration: "none",
                      padding: "8px 14px",
                      fontSize: 12,
                    }}
                  >
                    🌐 District Portal ↗
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Explorer Sub-Tabs */}
          <div style={{ ...styles.tabRow, marginBottom: 16 }}>
            <button
              type="button"
              style={styles.tab(activeTab === "schemes")}
              onClick={() => setActiveTab("schemes")}
            >
              🏛 Relevant Schemes ({visibleSchemes.length})
            </button>
            <button
              type="button"
              style={styles.tab(activeTab === "services")}
              onClick={() => setActiveTab("services")}
            >
              🏢 Department Services &amp; Offices ({(districtData?.departmentServices?.length || 0) + (districtData?.centers?.length || 0)})
            </button>
          </div>

          {loadingDetail ? (
            <div style={{ ...styles.card, textAlign: "center", padding: "40px 20px", color: colors.textMuted }}>
              Loading schemes and department services for {selectedDistrict}…
            </div>
          ) : activeTab === "schemes" ? (
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                <div style={{ fontSize: 13, color: colors.textSecondary, fontWeight: 600 }}>
                  {districtData?.localPriorityCount || 0} local priority schemes + statewide benefits in {selectedDistrict}
                </div>
                <button
                  type="button"
                  onClick={() => setLocalOnly((v) => !v)}
                  style={{
                    background: localOnly ? colors.saffron : colors.white,
                    color: localOnly ? "#fff" : colors.indigo,
                    border: `1px solid ${localOnly ? colors.saffron : colors.indigoMid}`,
                    borderRadius: 16,
                    padding: "5px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {localOnly ? "📍 Showing Local Priority Only" : "Show Local Priority Only"}
                </button>
              </div>

              {visibleSchemes.map((scheme) => (
                <div
                  key={scheme.scheme_id}
                  style={{
                    ...styles.schemeCard,
                    borderLeft: `4px solid ${scheme.isLocalPriority ? colors.saffron : colors.indigo}`,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
                        {scheme.isLocalPriority && (
                          <span style={styles.schemeBadge(colors.saffron, colors.saffronLight)}>
                            📍 Local Priority
                          </span>
                        )}
                        <span style={styles.schemeBadge(colors.green, colors.greenLight)}>
                          {scheme.sector || scheme.category}
                        </span>
                        {scheme.matchScore > 0 && (
                          <span style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>
                            {scheme.matchScore}% Match
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: 16, fontWeight: 700, color: colors.indigo, marginBottom: 4 }}>
                        {scheme.name}
                      </div>
                      <div style={{ fontSize: 12, color: colors.green, fontWeight: 600, marginBottom: 6 }}>
                        ✓ {scheme.localReason}
                      </div>
                      <p style={{ fontSize: accessibilityMode ? 15 : 13, color: colors.textSecondary, margin: "0 0 10px", lineHeight: 1.5 }}>
                        {accessibilityMode && scheme.description_simple ? scheme.description_simple : scheme.description}
                      </p>

                      {scheme.benefits_amount && (
                        <div style={{ fontSize: 13, fontWeight: 700, color: colors.saffron }}>
                          Benefit: {scheme.benefits_amount}
                        </div>
                      )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {scheme.apply_url && (
                        <a
                          href={scheme.apply_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ ...styles.btnPrimary, textDecoration: "none", padding: "8px 14px", fontSize: 12, textAlign: "center" }}
                        >
                          Apply / Form ↗
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setPage("schemes")}
                        style={{
                          ...styles.btnSecondary,
                          background: colors.indigoLight,
                          color: colors.indigo,
                          border: `1px solid ${colors.indigoMid}`,
                          padding: "7px 12px",
                          fontSize: 12,
                        }}
                      >
                        Check Eligibility &amp; Docs →
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div>
              {/* Regional Department Services */}
              <h3 style={{ fontSize: 15, fontWeight: 800, color: colors.indigo, marginTop: 0, marginBottom: 10 }}>
                Department Services in {selectedDistrict}
              </h3>
              {(districtData?.departmentServices || []).map((srv) => (
                <div key={srv.name} style={{ ...styles.card, padding: "14px 16px", marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: colors.indigo }}>{srv.name}</div>
                      <div style={{ fontSize: 11, color: colors.saffron, fontWeight: 700, marginBottom: 4 }}>{srv.department}</div>
                      <div style={{ fontSize: 13, color: colors.textSecondary }}>{srv.desc}</div>
                    </div>
                    <a
                      href={srv.portal}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ ...styles.btnPrimary, textDecoration: "none", padding: "7px 12px", fontSize: 12 }}
                    >
                      Open Service ↗
                    </a>
                  </div>
                </div>
              ))}

              {/* Local District Offices */}
              <h3 style={{ fontSize: 15, fontWeight: 800, color: colors.indigo, marginTop: 18, marginBottom: 10 }}>
                Local Offices &amp; e-Sevai Counters in {selectedDistrict}
              </h3>
              {(districtData?.centers || []).map((c) => (
                <div key={c.id} style={{ ...styles.card, padding: "14px 16px", marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ flex: 1 }}>
                      <span style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>{c.typeLabel}</span>
                      <div style={{ fontSize: 14, fontWeight: 700, color: colors.indigo, marginTop: 6 }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: colors.textSecondary, margin: "4px 0" }}>{c.address}</div>
                      <div style={{ fontSize: 12, color: colors.textMuted }}>
                        🕒 {c.hours} · 📞 {c.phone}
                      </div>
                    </div>
                    <a
                      href={
                        Number.isFinite(c.lat) && Number.isFinite(c.lng)
                          ? `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`
                          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name}, ${c.address}`)}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        ...styles.btnSecondary,
                        textDecoration: "none",
                        background: colors.greenLight,
                        color: colors.green,
                        border: `1px solid ${colors.green}`,
                        padding: "7px 12px",
                        fontSize: 12,
                      }}
                    >
                      🧭 Directions ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
