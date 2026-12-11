import { useState, useEffect } from "react";
import { colors, styles, TN_DISTRICTS } from "../constants";
import { fetchServiceCenters } from "../api/centers-api";

const TYPE_FILTERS = [
  { id: "all", label: "All Offices", icon: "🏛" },
  { id: "esevai", label: "e-Sevai Centers", icon: "💻" },
  { id: "district_office", label: "District Offices", icon: "🏢" },
  { id: "welfare_office", label: "Welfare Dept Offices", icon: "🤝" },
];

function getTypeStyle(type) {
  if (type === "esevai") return { color: colors.saffron, bg: colors.saffronLight };
  if (type === "district_office") return { color: colors.indigo, bg: colors.indigoLight };
  return { color: colors.green, bg: colors.greenLight };
}

function buildOsmEmbedUrl(lat, lng) {
  const delta = 0.008;
  const left = (lng - delta).toFixed(5);
  const bottom = (lat - delta).toFixed(5);
  const right = (lng + delta).toFixed(5);
  const top = (lat + delta).toFixed(5);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lng.toFixed(5)}`;
}

function buildMapUrl(center, fallbackLat = 13.0960, fallbackLng = 80.2922) {
  const lat = center?.lat ?? fallbackLat;
  const lng = center?.lng ?? fallbackLng;
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  const query = encodeURIComponent(`${center?.name || "Tamil Nadu"}, ${center?.address || ""}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

function buildDirectionsUrl(center) {
  if (Number.isFinite(center?.lat) && Number.isFinite(center?.lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${center.lat},${center.lng}`;
  }
  const query = encodeURIComponent(`${center.name}, ${center.address}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export default function CentersPage({ profile }) {
  const [district, setDistrict] = useState(profile?.district || "All");
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [centers, setCenters] = useState([]);
  const [totalAvailable, setTotalAvailable] = useState(0);
  const [showAllLimit, setShowAllLimit] = useState(false);
  const [mapInteractive, setMapInteractive] = useState(false);
  const [nearestDistrict, setNearestDistrict] = useState(null);
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    if (profile?.district && district === "All" && !userCoords) {
      setDistrict(profile.district);
    }
  }, [profile?.district]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFetchError("");

    fetchServiceCenters({
      district,
      type: typeFilter,
      search,
      lat: userCoords?.lat ?? null,
      lng: userCoords?.lng ?? null,
      limit: showAllLimit ? 1000 : null,
    })
      .then((data) => {
        if (cancelled) return;
        const list = data.centers || [];
        setCenters(list);
        setTotalAvailable(data.totalAvailable ?? list.length);
        setNearestDistrict(data.nearestDistrict || null);
        setSelectedCenter((prev) => {
          if (prev && list.some((c) => c.id === prev.id)) {
            return list.find((c) => c.id === prev.id);
          }
          return list[0] || null;
        });
      })
      .catch((err) => {
        if (!cancelled) setFetchError(err.message || "Could not load nearby centers.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [district, typeFilter, search, userCoords, showAllLimit]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser. Select your district instead.");
      return;
    }

    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setDistrict("All");
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocationError(
          err.code === 1
            ? "Location permission denied. Choose your district from the dropdown below."
            : "Unable to detect your GPS location. Please choose your district."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const clearLocation = () => {
    setUserCoords(null);
    setNearestDistrict(null);
    setLocationError("");
    setDistrict(profile?.district || "All");
  };

  const mapLat = selectedCenter?.lat ?? userCoords?.lat ?? 13.0960;
  const mapLng = selectedCenter?.lng ?? userCoords?.lng ?? 80.2922;
  const directMapUrl = buildMapUrl(selectedCenter, mapLat, mapLng);

  return (
    <div style={{ ...styles.page, maxWidth: 1100 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
        <div>
          <span style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>
            Tamil Nadu Citizen Facilitation
          </span>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: colors.indigo, margin: "8px 0 4px" }}>
            🏛 Nearby Government Service Centers
          </h1>
          <p style={{ fontSize: 14, color: colors.textSecondary, margin: 0 }}>
            Find nearby Arasu e-Sevai centers, District Collectorates, and Welfare Department offices for document verification & scheme help.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            style={{
              ...styles.btnPrimary,
              padding: "10px 16px",
              fontSize: 13,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            {locating ? "Detecting Location…" : "📍 Use My Location"}
          </button>
          {userCoords && (
            <button
              type="button"
              onClick={clearLocation}
              style={{
                ...styles.btnSecondary,
                background: colors.white,
                color: colors.textSecondary,
                border: `1px solid ${colors.border}`,
                padding: "10px 14px",
                fontSize: 13,
              }}
            >
              Clear GPS
            </button>
          )}
        </div>
      </div>

      {/* Location / Profile Context Banner */}
      {(userCoords || profile?.district || locationError) && (
        <div style={{ marginBottom: 16 }}>
          {userCoords && (
            <div style={{
              padding: "10px 14px",
              borderRadius: 10,
              background: colors.greenLight,
              border: `1px solid ${colors.green}`,
              color: colors.green,
              fontSize: 13,
              fontWeight: 600,
            }}>
              ✓ Sorted by distance from your current GPS location
              {nearestDistrict ? ` (Nearest district: ${nearestDistrict})` : ""}.
            </div>
          )}
          {!userCoords && profile?.district && (
            <div style={{
              padding: "10px 14px",
              borderRadius: 10,
              background: colors.indigoLight,
              border: `1px solid ${colors.indigoMid}`,
              color: colors.indigo,
              fontSize: 13,
              fontWeight: 600,
            }}>
              📍 Showing offices based on your saved profile district ({profile.district}
              {profile.taluk ? `, ${profile.taluk}` : ""}). Change district or click "Use My Location" anytime.
            </div>
          )}
          {locationError && (
            <div style={{
              padding: "10px 14px",
              borderRadius: 10,
              background: colors.saffronLight,
              border: `1px solid ${colors.saffronMid}`,
              color: colors.saffron,
              fontSize: 13,
              fontWeight: 600,
            }}>
              ⚠️ {locationError}
            </div>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div style={{ ...styles.card, padding: "16px 20px", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {TYPE_FILTERS.map((t) => {
            const active = typeFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                style={{
                  ...styles.langPill(active),
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: 12 }}>
          <select
            style={styles.select}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            aria-label="Filter by district"
          >
            <option value="All">All 38 Tamil Nadu Districts</option>
            {TN_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <input
            type="text"
            style={styles.input}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by office name, taluk, pincode, or service (e.g. Income Certificate, Pension, Adi Dravidar)..."
          />
        </div>
      </div>

      {/* Main Content Grid: Centers List + Map Preview */}
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 20, alignItems: "start" }}>
        {/* Left: Centers List */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            <div style={{ fontSize: 13, color: colors.textSecondary, fontWeight: 600 }}>
              {loading
                ? "Finding centers…"
                : totalAvailable > centers.length
                ? `Showing ${centers.length} of ${totalAvailable} government service centers`
                : `Showing ${centers.length} government service center${centers.length === 1 ? "" : "s"}`}
            </div>
            {!loading && totalAvailable > centers.length && (
              <button
                type="button"
                onClick={() => setShowAllLimit(true)}
                style={{
                  background: colors.indigoLight,
                  color: colors.indigo,
                  border: `1px solid ${colors.indigoMid}`,
                  borderRadius: 6,
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Load All {totalAvailable} Centers
              </button>
            )}
          </div>

          {fetchError && (
            <div style={{ ...styles.card, borderColor: colors.danger, color: colors.danger, fontSize: 13 }}>
              ⚠️ {fetchError}
            </div>
          )}

          {!loading && !fetchError && centers.length === 0 && (
            <div style={{ ...styles.card, textAlign: "center", padding: "36px 20px", color: colors.textMuted }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
              <div style={{ fontWeight: 700, color: colors.indigo, marginBottom: 4 }}>No matching offices found</div>
              <div style={{ fontSize: 13 }}>Try clearing your search filter or switching to "All Offices".</div>
            </div>
          )}

          {centers.map((center) => {
            const badgeStyle = getTypeStyle(center.type);
            const isSelected = selectedCenter?.id === center.id;

            return (
              <div
                key={center.id}
                onClick={() => setSelectedCenter(center)}
                style={{
                  ...styles.card,
                  padding: "16px 18px",
                  marginBottom: 12,
                  cursor: "pointer",
                  border: isSelected ? `2px solid ${colors.indigo}` : `1px solid ${colors.border}`,
                  borderLeft: `4px solid ${badgeStyle.color}`,
                  boxShadow: isSelected ? "0 6px 18px rgba(26,60,122,0.10)" : "none",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={styles.schemeBadge(badgeStyle.color, badgeStyle.bg)}>
                      {center.typeLabel}
                    </span>
                    <span style={styles.schemeBadge(colors.textSecondary, "#F3F2EE")}>
                      {center.district}
                    </span>
                    {center.source === "OpenStreetMap" && (
                      <span style={styles.schemeBadge(colors.green, colors.greenLight)}>
                        Live Map Pin
                      </span>
                    )}
                  </div>

                  {center.distanceKm !== null && center.distanceKm !== undefined && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: colors.saffron }}>
                      📍 {center.distanceKm} km away
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 15, fontWeight: 700, color: colors.indigo, marginBottom: 4 }}>
                  {center.name}
                </div>
                <div style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 8, lineHeight: 1.45 }}>
                  {center.address}
                </div>

                <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: colors.textMuted, marginBottom: 10 }}>
                  <span>🕒 {center.hours}</span>
                  <span>📞 {center.phone}</span>
                </div>

                {center.services?.length > 0 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                    {center.services.slice(0, 4).map((srv, idx) => (
                      <span key={idx} style={{
                        fontSize: 11,
                        padding: "2px 8px",
                        borderRadius: 6,
                        background: colors.surface,
                        border: `1px solid ${colors.border}`,
                        color: colors.textSecondary,
                      }}>
                        {srv}
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCenter(center);
                      document.getElementById("center-map-preview")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    }}
                    style={{
                      ...styles.btnSecondary,
                      background: colors.indigoLight,
                      color: colors.indigo,
                      border: `1px solid ${colors.indigoMid}`,
                      padding: "6px 12px",
                      fontSize: 12,
                    }}
                  >
                    🗺 View on Map
                  </button>
                  <a
                    href={buildDirectionsUrl(center)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      ...styles.btnPrimary,
                      textDecoration: "none",
                      padding: "6px 12px",
                      fontSize: 12,
                    }}
                  >
                    🧭 Directions ↗
                  </a>
                  {center.portalUrl && (
                    <a
                      href={center.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        ...styles.btnSecondary,
                        textDecoration: "none",
                        background: colors.white,
                        color: colors.textSecondary,
                        border: `1px solid ${colors.border}`,
                        padding: "6px 12px",
                        fontSize: 12,
                      }}
                    >
                      🌐 Official Portal ↗
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Sticky Map & Helpline Card */}
        <div id="center-map-preview" style={{ position: "sticky", top: 72, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ ...styles.card, padding: 16, marginBottom: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: colors.indigo }}>
                {selectedCenter ? `📍 ${selectedCenter.name}` : "📍 Tamil Nadu Service Center Map"}
              </div>
              <button
                type="button"
                onClick={() => setMapInteractive((v) => !v)}
                style={{
                  background: mapInteractive ? colors.indigo : colors.surface,
                  color: mapInteractive ? colors.white : colors.textSecondary,
                  border: `1px solid ${colors.border}`,
                  borderRadius: 6,
                  padding: "3px 8px",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {mapInteractive ? "🔒 Lock Click-to-Map" : "🔍 Pan/Zoom"}
              </button>
            </div>

            <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", border: `1px solid ${colors.border}`, height: 300, background: "#eef2f6" }}>
              <iframe
                title="Service Center Location Map"
                src={buildOsmEmbedUrl(mapLat, mapLng)}
                style={{ width: "100%", height: "100%", border: 0 }}
                loading="lazy"
              />
              {!mapInteractive && (
                <a
                  href={directMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Click map to open in Google Maps"
                  aria-label="Open selected center location in Google Maps"
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 2,
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "flex-end",
                    padding: 10,
                    textDecoration: "none",
                    background: "linear-gradient(to top, rgba(16, 36, 74, 0.14) 0%, transparent 35%)",
                    cursor: "pointer",
                  }}
                >
                  <span style={{
                    background: colors.indigo,
                    color: colors.white,
                    padding: "6px 12px",
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.25)",
                  }}>
                    🗺 Click map to open in Google Maps ↗
                  </span>
                </a>
              )}
            </div>

            {selectedCenter && (
              <div style={{ marginTop: 12, fontSize: 12, color: colors.textSecondary, lineHeight: 1.55 }}>
                <div><strong>Office Type:</strong> {selectedCenter.typeLabel}</div>
                {selectedCenter.department && <div><strong>Department:</strong> {selectedCenter.department}</div>}
                <div><strong>Address:</strong> {selectedCenter.address}</div>
                <div><strong>Coordinates:</strong> {selectedCenter.lat.toFixed(5)}, {selectedCenter.lng.toFixed(5)}</div>
                <div><strong>Timings:</strong> {selectedCenter.hours}</div>
                <div><strong>Helpline / Phone:</strong> {selectedCenter.phone}</div>
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <a
                    href={directMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      ...styles.btnSecondary,
                      textDecoration: "none",
                      background: colors.indigoLight,
                      color: colors.indigo,
                      border: `1px solid ${colors.indigoMid}`,
                      padding: "6px 12px",
                      fontSize: 12,
                    }}
                  >
                    🗺 Open in Google Maps ↗
                  </a>
                  <a
                    href={buildDirectionsUrl(selectedCenter)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      ...styles.btnPrimary,
                      textDecoration: "none",
                      padding: "6px 12px",
                      fontSize: 12,
                    }}
                  >
                    🧭 Get Directions ↗
                  </a>
                </div>
              </div>
            )}
          </div>

          <div style={{ ...styles.card, padding: 16, marginBottom: 0, background: colors.indigoLight, border: `1px solid ${colors.indigoMid}` }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: colors.indigo, marginBottom: 8 }}>
              ☎️ Tamil Nadu Official Helplines
            </div>
            <div style={{ fontSize: 12, color: colors.textSecondary, display: "flex", flexDirection: "column", gap: 4 }}>
              <div><strong>e-Sevai Helpdesk:</strong> 1800-425-1333</div>
              <div><strong>CM Helpline (Scheme Grievances):</strong> 1100</div>
              <div><strong>Social Welfare Toll-Free:</strong> 1800-425-4335</div>
              <div><strong>Women Helpline (24/7):</strong> 181</div>
            </div>
            <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 10 }}>
              Tip: Carry your original Aadhaar Card, Ration Card, Income/Community Certificates, and Bank Passbook when visiting an office.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
