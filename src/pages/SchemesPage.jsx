import { useState, useEffect } from "react";
import { colors, styles, SECTORS } from "../constants";
import { fetchSchemes, matchSchemes } from "../api/schemes-api";

// Fallback mock data when server is offline
const MOCK_SCHEMES = [
  {
    scheme_id: "kmagilir-001", name: "Kalaignar Magalir Urimai Thittam",
    ministry: "Department of Social Welfare & Women Empowerment", sector: "Women & Child",
    benefits_amount: "₹1,000/month",
    description: "Monthly financial assistance of ₹1,000 to eligible women heads of household in Tamil Nadu to improve their economic status and financial independence.",
    description_simple: "Get ₹1,000 every month directly in your bank account if you are a woman who leads your family.",
    required_documents: ["Aadhaar Card", "Bank Passbook", "Ration Card", "Income Certificate", "Community Certificate"],
    status: "Applied", statusColor: colors.green, matchScore: 97,
    official_url: "https://www.tn.gov.in", application_url: "https://magalir.tn.gov.in", helpline: "044-28555201",
  },
  {
    scheme_id: "pudhumaipenn-001", name: "Pudhumai Penn Scheme",
    ministry: "Department of School Education", sector: "Education",
    benefits_amount: "₹1,000/month",
    description: "Monthly stipend of ₹1,000 for girls who studied from Class 6 to 12 in Tamil Nadu government schools and have joined higher education in government colleges.",
    description_simple: "Girls who studied in government schools and now in government colleges get ₹1,000 every month.",
    required_documents: ["Aadhaar Card", "Govt School TC (Class 6–12)", "College Admission Proof", "Bank Passbook"],
    status: "Pending documents", statusColor: colors.saffron, matchScore: 92,
    official_url: "https://www.tn.gov.in", application_url: "https://pudhumaipenn.tn.gov.in", helpline: "1800-102-8198",
  },
  {
    scheme_id: "cmchis-001", name: "Chief Minister's Comprehensive Health Insurance Scheme",
    ministry: "Department of Health & Family Welfare", sector: "Health",
    benefits_amount: "₹5 lakh/year",
    description: "Free health insurance covering up to ₹5 lakh per year for families with annual income below ₹72,000. Covers 1,027+ treatments at government and private hospitals.",
    description_simple: "Free hospital treatment up to ₹5 lakh per year for low-income Tamil Nadu families.",
    required_documents: ["Aadhaar Card", "Ration Card", "Income Certificate", "CMCHIS Application Form"],
    status: "Not applied", statusColor: colors.textMuted, matchScore: 88,
    official_url: "https://www.cmchistn.com", application_url: "https://www.cmchistn.com", helpline: "044-28592828",
  },
  {
    scheme_id: "naanmudhalvan-001", name: "Naan Mudhalvan",
    ministry: "Department of Skill Development", sector: "Employment",
    benefits_amount: "Free training + placement",
    description: "Flagship skill development programme to train Tamil Nadu youth with industry-relevant skills and ensure employability through placement support and internships.",
    description_simple: "Free skill training for Tamil Nadu youth — get certified and placed in a job.",
    required_documents: ["Aadhaar Card", "Educational Certificates", "Community Certificate", "Bank Passbook"],
    status: "Not applied", statusColor: colors.textMuted, matchScore: 79,
    official_url: "https://naanmudhalvan.tn.gov.in", application_url: "https://naanmudhalvan.tn.gov.in/register", helpline: "1800-599-0019",
  },
  {
    scheme_id: "kalaignarkanavu-001", name: "Kalaignar Kanavu Illam Scheme",
    ministry: "Tamil Nadu Housing Board", sector: "Housing",
    benefits_amount: "Subsidised housing",
    description: "Affordable housing scheme providing pucca homes to low-income families and urban poor. Eligible beneficiaries receive a fully constructed home at highly subsidised rates.",
    description_simple: "Get an affordable permanent home if you belong to a low-income family in Tamil Nadu.",
    required_documents: ["Aadhaar Card", "Income Certificate", "Community Certificate", "Application Form"],
    status: "Not applied", statusColor: colors.textMuted, matchScore: 74,
    official_url: "https://www.tnhb.tn.gov.in", application_url: "https://www.tnhb.tn.gov.in", helpline: "044-28520218",
  },
];

function formatDate(str) {
  if (!str) return null;
  try { return new Date(str).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
  catch { return str; }
}

export default function SchemesPage({ setPage, setSelectedScheme, profile }) {
  const [sector, setSector] = useState("All");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const [lastSynced, setLastSynced] = useState(null);
  const [sectors, setSectors] = useState(SECTORS);

  useEffect(() => {
    loadSchemes();
  }, [sector, search, profile]);

  async function loadSchemes() {
    setLoading(true);
    try {
      let data;
      if (profile && Object.keys(profile).some(k => k !== "language" && profile[k])) {
        // Use eligibility matching if profile is filled
        data = await matchSchemes(profile, { sector, limit: 50 });
      } else {
        data = await fetchSchemes({ sector, search, limit: 50 });
      }
      setSchemes(data);
      setServerOnline(true);
      setLastSynced(new Date().toISOString());
    } catch {
      // Fallback to mock data
      const filtered = sector === "All" ? MOCK_SCHEMES : MOCK_SCHEMES.filter(s => s.sector === sector);
      setSchemes(filtered);
      setServerOnline(false);
    } finally {
      setLoading(false);
    }
  }

  const displaySchemes = schemes;

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, flexWrap: "wrap", gap: 10 }}>
        <h2 style={{ ...styles.sectionTitle, margin: 0 }}>Matched Schemes</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {lastSynced && serverOnline && (
            <span style={{ fontSize: 11, color: colors.textMuted }}>
              Live data · Last updated {formatDate(lastSynced)}
            </span>
          )}
          <div style={{
            background: serverOnline ? colors.greenLight : "#fef3c7",
            color: serverOnline ? colors.green : "#92400e",
            padding: "4px 12px", borderRadius: 20, fontSize: 13, fontWeight: 600,
          }}>
            {loading ? "Loading…" : `${displaySchemes.length} schemes found`}
          </div>
        </div>
      </div>
      <p style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 16 }}>
        {serverOnline
          ? "Live data from government portals — sorted by eligibility match score"
          : "Based on your profile — sorted by eligibility match score"}
      </p>

      {/* Search bar */}
      <div style={{ position: "relative", marginBottom: 16 }}>
        <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: colors.textMuted, fontSize: 16 }}>🔍</span>
        <input
          style={{ ...styles.input, paddingLeft: 42, fontSize: 14 }}
          placeholder="Search Tamil Nadu schemes by name, department, or keyword…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Sector tabs */}
      <div style={styles.tabRow}>
        {sectors.map((s) => (
          <button key={s} style={styles.tab(sector === s)} onClick={() => setSector(s)}>{s}</button>
        ))}
      </div>

      {/* Loading state */}
      {loading && (
        <div style={{ textAlign: "center", padding: "48px 24px", color: colors.textMuted }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⟳</div>
          <div>Loading schemes…</div>
        </div>
      )}

      {/* Scheme cards */}
      {!loading && displaySchemes.map((scheme) => {
        const docs = Array.isArray(scheme.required_documents) ? scheme.required_documents :
          (typeof scheme.required_documents === "string" ? JSON.parse(scheme.required_documents || "[]") : []);
        const score = scheme.matchScore ?? scheme.match ?? 0;
        const isExpanded = expanded === scheme.scheme_id;

        return (
          <div key={scheme.scheme_id} style={{
            ...styles.schemeCard,
            transition: "box-shadow 0.2s",
            boxShadow: isExpanded ? "0 4px 20px rgba(0,0,0,0.08)" : "none",
          }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 700, fontSize: 16, color: colors.indigo }}>{scheme.name}</span>
                  <span style={styles.schemeBadge(colors.green, colors.greenLight)}>{scheme.sector || scheme.category}</span>
                </div>
                <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: 8 }}>{scheme.ministry}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: colors.saffron }}>
                    {scheme.benefits_amount || scheme.benefit}
                  </span>
                  {scheme.helpline && (
                    <span style={{ fontSize: 12, color: colors.textMuted }}>📞 {scheme.helpline}</span>
                  )}
                </div>
                {score > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 12, color: colors.textSecondary, minWidth: 80 }}>Match score</span>
                    <div style={styles.matchBar}>
                      <div style={styles.matchFill(score, score > 90 ? colors.green : score > 80 ? colors.saffron : colors.indigoMid)} />
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: score > 90 ? colors.green : colors.saffron, minWidth: 36 }}>
                      {score}%
                    </span>
                  </div>
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
                {scheme.status && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div style={styles.statusDot(scheme.statusColor || colors.textMuted)} />
                    <span style={{ fontSize: 12, color: scheme.statusColor || colors.textMuted, fontWeight: 600 }}>{scheme.status}</span>
                  </div>
                )}
                <button
                  style={{ ...styles.btnPrimary, padding: "8px 16px", fontSize: 13 }}
                  onClick={() => setExpanded(isExpanded ? null : scheme.scheme_id)}
                >
                  {isExpanded ? "Hide details ↑" : "View details ↓"}
                </button>
              </div>
            </div>

            {/* Expanded details */}
            {isExpanded && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${colors.border}` }}>
                {/* Simple description */}
                {scheme.description_simple && (
                  <div style={{
                    background: colors.greenLight, border: `1px solid ${colors.green}22`,
                    borderRadius: 8, padding: "10px 14px", marginBottom: 12, fontSize: 14,
                    color: colors.green, fontWeight: 500, lineHeight: 1.5,
                  }}>
                    💡 {scheme.description_simple}
                  </div>
                )}
                <p style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 12, lineHeight: 1.6 }}>
                  {scheme.description}
                </p>

                {/* Match reasons */}
                {scheme.matchReasons?.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6, color: colors.green }}>✓ Why you qualify</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {scheme.matchReasons.map((r, i) => (
                        <span key={i} style={styles.schemeBadge(colors.green, colors.greenLight)}>{r}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Missing criteria */}
                {scheme.missingCriteria?.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6, color: colors.danger }}>⚠ Criteria gaps</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {scheme.missingCriteria.map((r, i) => (
                        <span key={i} style={styles.schemeBadge(colors.danger, colors.dangerLight)}>{r}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Required documents */}
                {docs.length > 0 && (
                  <>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8, color: colors.indigo }}>Required documents</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                      {docs.map((d, i) => (
                        <span key={i} style={styles.schemeBadge(colors.indigo, colors.indigoLight)}>📄 {d}</span>
                      ))}
                    </div>
                  </>
                )}

                {/* Application process */}
                {scheme.application_process && (
                  <div style={{ marginBottom: 16, padding: "10px 14px", background: colors.indigoLight, borderRadius: 8, fontSize: 13, color: colors.textSecondary, lineHeight: 1.6 }}>
                    <div style={{ fontWeight: 600, color: colors.indigo, marginBottom: 4 }}>How to apply</div>
                    {scheme.application_process}
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    onClick={() => {
                      setSelectedScheme(scheme);
                      setPage("form-filler");
                    }}
                    style={{
                      ...styles.btnPrimary,
                      background: "linear-gradient(135deg, #FF6B00 0%, #FF9E00 100%)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      boxShadow: "0 2px 6px rgba(255,107,0,0.3)",
                      border: "none",
                      padding: "10px 20px",
                      borderRadius: 8,
                      fontWeight: 700,
                      cursor: "pointer",
                      color: "#fff",
                      transition: "transform 0.15s ease",
                    }}
                  >
                    ⚡ Apply with AI Form Filler
                  </button>
                  {scheme.application_url && (
                    <a href={scheme.application_url} target="_blank" rel="noreferrer"
                      style={{ ...styles.btnSecondary, textDecoration: "none", background: "#fff", color: colors.textSecondary, border: `1px solid ${colors.border}`, display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 20px", borderRadius: 8, fontSize: 13 }}>
                      Apply now (External) →
                    </a>
                  )}
                  {scheme.official_url && scheme.official_url !== scheme.application_url && (
                    <a href={scheme.official_url} target="_blank" rel="noreferrer"
                      style={{ ...styles.btnSecondary, textDecoration: "none", background: "#fff", color: colors.textSecondary, border: `1px solid ${colors.border}`, display: "inline-flex", alignItems: "center", gap: 6 }}>
                      Official portal ↗
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {!loading && displaySchemes.length === 0 && (
        <div style={{ textAlign: "center", padding: "48px 24px", color: colors.textMuted }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
          <div style={{ fontWeight: 700, color: colors.indigo, marginBottom: 8 }}>No schemes found</div>
          <div>Try a different search term or sector filter</div>
        </div>
      )}
    </div>
  );
}
