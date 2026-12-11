import { useState, useEffect, useRef } from "react";
import { colors, styles, SECTORS } from "../constants";
import { fetchSchemes, matchSchemes, fetchPortalSources, triggerSync, fetchSearchSuggestions } from "../api/schemes-api";
import { getDocumentChecklist, updateDocumentChecklistItem, getUserDocuments } from "../api/profile-api";
import { downloadSchemeReportPdf } from "../utils/schemeReportPdf";

const CHECKLIST_STORAGE_KEY = "nalamconnect_doc_checklist";

function loadLocalChecklist() {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalChecklist(map) {
  try {
    localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function getDefaultDocsForSector(sector = "") {
  const sec = String(sector || "").toLowerCase();
  if (sec.includes("education") || sec.includes("scholar")) {
    return ["Aadhaar Card", "Educational Certificates", "Income Certificate", "Community Certificate", "Bank Passbook"];
  }
  if (sec.includes("agri") || sec.includes("farm")) {
    return ["Aadhaar Card", "Land Ownership Records (Chitta/Adangal)", "Bank Passbook", "Ration Card"];
  }
  if (sec.includes("health")) {
    return ["Aadhaar Card", "Ration Card", "Income Certificate", "Passport Size Photo"];
  }
  if (sec.includes("housing")) {
    return ["Aadhaar Card", "Income Certificate", "Community Certificate", "Ration Card", "Land / No-House Proof"];
  }
  return ["Aadhaar Card", "Ration Card", "Income Certificate", "Bank Passbook"];
}

function isDocAutoReady(docName, profile, uploadedDocs) {
  const docLower = String(docName || "").toLowerCase();
  const uploadedTypes = (uploadedDocs || []).map((d) => String(d.document_type || "").toLowerCase());

  if (docLower.includes("aadhaar") || docLower.includes("aadhar")) {
    return uploadedTypes.some((t) => t.includes("aadhaar") || t.includes("aadhar"));
  }
  if (docLower.includes("pan")) {
    return Boolean(profile?.pan_number) || uploadedTypes.some((t) => t.includes("pan"));
  }
  if (docLower.includes("income")) {
    return profile?.income_cert_available === "Yes" || uploadedTypes.some((t) => t.includes("income"));
  }
  if (docLower.includes("community") || docLower.includes("caste")) {
    return (
      (Boolean(profile?.sensitive_category_consent) && Boolean(profile?.community || profile?.category)) ||
      uploadedTypes.some((t) => t.includes("community") || t.includes("caste"))
    );
  }
  if (docLower.includes("ration")) {
    return (
      (Boolean(profile?.ration_card_type) && profile.ration_card_type !== "None") ||
      uploadedTypes.some((t) => t.includes("ration"))
    );
  }
  if (docLower.includes("disability") || docLower.includes("udid")) {
    return Boolean(profile?.disability && profile.disability !== "None" && profile.disability_percentage);
  }
  return false;
}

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
    official_url: "https://www.tn.gov.in/", application_url: "https://kmut.tn.gov.in/", helpline: "044-28555201",
  },
  {
    scheme_id: "pudhumaipenn-001", name: "Pudhumai Penn Scheme",
    ministry: "Department of School Education", sector: "Education",
    benefits_amount: "₹1,000/month",
    description: "Monthly stipend of ₹1,000 for girls who studied from Class 6 to 12 in Tamil Nadu government schools and have joined higher education in government colleges.",
    description_simple: "Girls who studied in government schools and now in government colleges get ₹1,000 every month.",
    required_documents: ["Aadhaar Card", "Govt School TC (Class 6–12)", "College Admission Proof", "Bank Passbook"],
    status: "Pending documents", statusColor: colors.saffron, matchScore: 92,
    official_url: "https://www.tn.gov.in/schemes.php", application_url: "https://umis.tn.gov.in/", helpline: "1800-102-8198",
  },
  {
    scheme_id: "cmchis-001", name: "Chief Minister's Comprehensive Health Insurance Scheme",
    ministry: "Department of Health & Family Welfare", sector: "Health",
    benefits_amount: "₹5 lakh/year",
    description: "Free health insurance covering up to ₹5 lakh per year for families with annual income below ₹72,000. Covers 1,027+ treatments at government and private hospitals.",
    description_simple: "Free hospital treatment up to ₹5 lakh per year for low-income Tamil Nadu families.",
    required_documents: ["Aadhaar Card", "Ration Card", "Income Certificate", "CMCHIS Application Form"],
    status: "Not applied", statusColor: colors.textMuted, matchScore: 88,
    official_url: "https://www.tnhealth.tn.gov.in/", application_url: "https://www.cmchistn.com/", helpline: "044-28592828",
  },
  {
    scheme_id: "naanmudhalvan-001", name: "Naan Mudhalvan",
    ministry: "Department of Skill Development", sector: "Employment",
    benefits_amount: "Free training + placement",
    description: "Flagship skill development programme to train Tamil Nadu youth with industry-relevant skills and ensure employability through placement support and internships.",
    description_simple: "Free skill training for Tamil Nadu youth — get certified and placed in a job.",
    required_documents: ["Aadhaar Card", "Educational Certificates", "Community Certificate", "Bank Passbook"],
    status: "Not applied", statusColor: colors.textMuted, matchScore: 79,
    official_url: "https://www.tn.gov.in/schemes.php", application_url: "https://portal.naanmudhalvan.tn.gov.in/", helpline: "1800-599-0019",
  },
  {
    scheme_id: "kalaignarkanavu-001", name: "Kalaignar Kanavu Illam Scheme",
    ministry: "Tamil Nadu Housing Board", sector: "Housing",
    benefits_amount: "Subsidised housing",
    description: "Affordable housing scheme providing pucca homes to low-income families and urban poor. Eligible beneficiaries receive a fully constructed home at highly subsidised rates.",
    description_simple: "Get an affordable permanent home if you belong to a low-income family in Tamil Nadu.",
    required_documents: ["Aadhaar Card", "Income Certificate", "Community Certificate", "Application Form"],
    status: "Not applied", statusColor: colors.textMuted, matchScore: 74,
    official_url: "https://www.tnrd.tn.gov.in/", application_url: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx", helpline: "044-28520218",
  },
];

function formatDate(str) {
  if (!str) return null;
  try { return new Date(str).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
  catch { return str; }
}

function HighlightedText({ text, query }) {
  const clean = String(text || "");
  const q = String(query || "").trim();
  if (!q) return clean;
  const idx = clean.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return clean;
  return (
    <>
      {clean.slice(0, idx)}
      <mark style={{ background: colors.saffronLight, color: colors.saffron, fontWeight: 800, padding: "0 2px", borderRadius: 3 }}>
        {clean.slice(idx, idx + q.length)}
      </mark>
      {clean.slice(idx + q.length)}
    </>
  );
}

export default function SchemesPage({ setPage, profile, accessibilityMode = false }) {
  const [sector, setSector] = useState("All");
  const [sourcePortal, setSourcePortal] = useState("All");
  const [recommendOnly, setRecommendOnly] = useState(true);
  const [portals, setPortals] = useState([]);
  const [showPortals, setShowPortals] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const [lastSynced, setLastSynced] = useState(null);
  const [sectors, setSectors] = useState(SECTORS);
  const [checklistMap, setChecklistMap] = useState(loadLocalChecklist);
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [savingDocKey, setSavingDocKey] = useState("");
  const [eligibilityFilter, setEligibilityFilter] = useState("all");
  const [suggestions, setSuggestions] = useState({ categories: [], schemes: [] });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestIdx, setActiveSuggestIdx] = useState(-1);
  const searchBoxRef = useRef(null);

  const hasProfileData = Boolean(
    profile && Object.keys(profile).some((k) => k !== "language" && k !== "user_id" && k !== "id" && profile[k])
  );

  useEffect(() => {
    fetchPortalSources()
      .then((list) => setPortals(list))
      .catch(() => {});

    getDocumentChecklist()
      .then((data) => {
        if (data?.success && Array.isArray(data.items)) {
          const serverMap = {};
          data.items.forEach((item) => {
            serverMap[`${item.scheme_id}::${item.document_name}`] = item.status;
          });
          setChecklistMap((prev) => {
            const merged = { ...prev, ...serverMap };
            saveLocalChecklist(merged);
            return merged;
          });
        }
      })
      .catch(() => {});

    getUserDocuments()
      .then((data) => {
        if (data?.documents) setUploadedDocs(data.documents);
      })
      .catch(() => {});
  }, []);

  const getDocStatus = (schemeId, docName) => {
    const key = `${schemeId}::${docName}`;
    if (checklistMap[key] === "ready" || checklistMap[key] === "pending") {
      return { status: checklistMap[key], autoDetected: false };
    }
    if (isDocAutoReady(docName, profile, uploadedDocs)) {
      return { status: "ready", autoDetected: true };
    }
    return { status: "pending", autoDetected: false };
  };

  const handleSetDocStatus = async (schemeId, docName, nextStatus) => {
    const key = `${schemeId}::${docName}`;
    setSavingDocKey(key);

    setChecklistMap((prev) => {
      const updated = { ...prev, [key]: nextStatus };
      saveLocalChecklist(updated);
      return updated;
    });

    try {
      await updateDocumentChecklistItem({
        scheme_id: schemeId,
        document_name: docName,
        status: nextStatus,
      });
    } catch {
      // Keep local update if offline
    } finally {
      setSavingDocKey("");
    }
  };

  useEffect(() => {
    loadSchemes();
  }, [sector, sourcePortal, search, profile]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      const q = search.trim();
      fetchSearchSuggestions(q)
        .then((res) => {
          if (!cancelled) {
            setSuggestions(res);
            setActiveSuggestIdx(-1);
          }
        })
        .catch(() => {
          if (cancelled) return;
          const qLower = q.toLowerCase();
          const localCategories = SECTORS.filter((s) => s !== "All" && (!qLower || s.toLowerCase().includes(qLower)))
            .slice(0, 4)
            .map((name) => ({ name, count: null }));
          const localSchemes = schemes
            .filter((s) => !qLower || (s.name || "").toLowerCase().includes(qLower) || (s.sector || "").toLowerCase().includes(qLower))
            .slice(0, 6)
            .map((s) => ({
              scheme_id: s.scheme_id,
              name: s.name,
              sector: s.sector || s.category || "General",
              benefits_amount: s.benefits_amount || s.benefit || "",
            }));
          setSuggestions({ categories: localCategories, schemes: localSchemes });
          setActiveSuggestIdx(-1);
        });
    }, 140);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, schemes]);

  const flatSuggestions = [
    ...suggestions.categories.map((c) => ({ kind: "category", item: c })),
    ...suggestions.schemes.map((s) => ({ kind: "scheme", item: s })),
  ];

  const handleSelectSuggestion = (entry) => {
    if (!entry) return;
    if (entry.kind === "category") {
      if (SECTORS.includes(entry.item.name)) {
        setSector(entry.item.name);
        setSearch("");
      } else {
        setSearch(entry.item.name);
      }
    } else {
      setSector("All");
      setRecommendOnly(false);
      setEligibilityFilter("all");
      setSearch(entry.item.name);
      setExpanded(entry.item.scheme_id);
    }
    setShowSuggestions(false);
    setActiveSuggestIdx(-1);
  };

  const handleSearchKeyDown = (e) => {
    if (!showSuggestions || flatSuggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestIdx((prev) => (prev + 1) % flatSuggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestIdx((prev) => (prev <= 0 ? flatSuggestions.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeSuggestIdx >= 0) {
      e.preventDefault();
      handleSelectSuggestion(flatSuggestions[activeSuggestIdx]);
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  async function handleSyncPortals() {
    setSyncing(true);
    try {
      await triggerSync();
      setTimeout(async () => {
        const list = await fetchPortalSources().catch(() => []);
        if (list.length) setPortals(list);
        await loadSchemes();
        setSyncing(false);
      }, 4500);
    } catch {
      setSyncing(false);
    }
  }

  async function loadSchemes() {
    setLoading(true);
    try {
      let data;
      if (hasProfileData) {
        data = await matchSchemes(profile, { sector, search, source: sourcePortal, limit: 150 });
      } else {
        data = await fetchSchemes({ sector, search, source: sourcePortal, limit: 150 });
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

  const activeSchemes = schemes.filter(
    (s) => s.is_active !== 0 && Boolean(s.apply_url || s.application_url || s.official_url)
  );
  const eligibleCount = activeSchemes.filter((s) => s.eligibilityStatus === "eligible").length;
  const partialCount = activeSchemes.filter((s) => s.eligibilityStatus === "partial").length;
  const notEligibleCount = activeSchemes.filter((s) => s.eligibilityStatus === "not_eligible").length;

  const baseSchemes =
    hasProfileData && recommendOnly && eligibilityFilter === "all"
      ? activeSchemes.filter((s) => (s.matchScore ?? s.match ?? 0) >= 40)
      : activeSchemes;

  const displaySchemes =
    hasProfileData && eligibilityFilter !== "all"
      ? baseSchemes.filter((s) => s.eligibilityStatus === eligibilityFilter)
      : baseSchemes;

  const getSchemeDocStates = (scheme) => {
    const parsedDocs = Array.isArray(scheme.required_documents)
      ? scheme.required_documents
      : typeof scheme.required_documents === "string"
      ? JSON.parse(scheme.required_documents || "[]")
      : [];
    const docs = parsedDocs.length > 0 ? parsedDocs : getDefaultDocsForSector(scheme.sector || scheme.category);
    return docs.map((name) => ({ name, ...getDocStatus(scheme.scheme_id, name) }));
  };

  const handleDownloadPdf = () => {
    if (!displaySchemes.length) return;
    downloadSchemeReportPdf({
      profile,
      schemes: displaySchemes,
      getDocStates: getSchemeDocStates,
    });
  };

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, flexWrap: "wrap", gap: 10 }}>
        <h2 style={{ ...styles.sectionTitle, margin: 0 }}>
          {hasProfileData ? "Recommended Government Schemes" : "Latest Available Schemes"}
        </h2>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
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
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={loading || displaySchemes.length === 0}
            aria-label={`Download PDF report for ${displaySchemes.length} matching schemes`}
            style={{
              ...styles.btnPrimary,
              padding: "6px 14px",
              fontSize: 12,
              opacity: loading || displaySchemes.length === 0 ? 0.6 : 1,
              cursor: loading || displaySchemes.length === 0 ? "not-allowed" : "pointer",
            }}
          >
            📄 Download PDF Report
          </button>
        </div>
      </div>
      <p style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 14 }}>
        {hasProfileData
          ? "Personalized recommendations ranked by match % from your saved profile — click Apply to open the original website"
          : "Showing current latest available schemes from official portals — complete your profile for personalized Recommend %"}
      </p>

      {/* Personalized Profile Summary Banner */}
      {hasProfileData && (
        <div style={{
          ...styles.card,
          padding: "12px 16px",
          marginBottom: 16,
          background: colors.indigoLight,
          border: `1px solid ${colors.indigoMid}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
        }}>
          <div style={{ fontSize: 13, color: colors.indigo, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span style={{ fontWeight: 700 }}>🎯 Tailored for:</span>
            <span>
              {[
                profile.name,
                profile.age ? `${profile.age} yrs` : null,
                profile.gender,
                profile.district,
                profile.education,
                profile.occupation,
                profile.annual_income ? `₹${Number(profile.annual_income).toLocaleString("en-IN")}/yr` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setRecommendOnly((v) => !v)}
              style={{
                background: recommendOnly ? colors.indigo : colors.white,
                color: recommendOnly ? "#fff" : colors.indigo,
                border: `1px solid ${colors.indigo}`,
                borderRadius: 6,
                padding: "5px 10px",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {recommendOnly ? "Showing Recommended (≥40%)" : "Showing All Latest"}
            </button>
            <button
              type="button"
              onClick={() => setPage("profile")}
              style={{
                background: colors.white,
                color: colors.indigo,
                border: `1px solid ${colors.indigoMid}`,
                borderRadius: 6,
                padding: "5px 10px",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Edit Profile
            </button>
          </div>
        </div>
      )}

      {/* Search bar with Smart Search Suggestions */}
      <div ref={searchBoxRef} style={{ position: "relative", marginBottom: 16 }}>
        <span
          aria-hidden="true"
          style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: colors.textMuted, fontSize: 16 }}
        >
          🔍
        </span>
        <input
          role="combobox"
          aria-label="Search Tamil Nadu schemes and categories"
          aria-expanded={showSuggestions && flatSuggestions.length > 0}
          aria-autocomplete="list"
          aria-controls="scheme-search-suggestions"
          style={{ ...styles.input, paddingLeft: 42, paddingRight: search ? 38 : 14, fontSize: 14 }}
          placeholder="Search schemes or categories (e.g. Scholarship, Farmer, Pension, Pudhumai Penn)…"
          value={search}
          onFocus={() => setShowSuggestions(true)}
          onChange={(e) => {
            setSearch(e.target.value);
            setShowSuggestions(true);
          }}
          onKeyDown={handleSearchKeyDown}
        />
        {search && (
          <button
            type="button"
            aria-label="Clear search query"
            onClick={() => {
              setSearch("");
              setShowSuggestions(true);
            }}
            style={{
              position: "absolute",
              right: 10,
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              color: colors.textMuted,
              cursor: "pointer",
              fontSize: 16,
              padding: "2px 6px",
            }}
          >
            ✕
          </button>
        )}

        {showSuggestions && flatSuggestions.length > 0 && (
          <div
            id="scheme-search-suggestions"
            role="listbox"
            style={{
              position: "absolute",
              top: "calc(100% + 4px)",
              left: 0,
              right: 0,
              zIndex: 50,
              background: colors.white,
              border: `1px solid ${colors.indigoMid}`,
              borderRadius: 12,
              boxShadow: "0 12px 28px rgba(26, 60, 122, 0.16)",
              maxHeight: 360,
              overflowY: "auto",
              padding: 8,
            }}
          >
            {suggestions.categories.length > 0 && (
              <div style={{ marginBottom: suggestions.schemes.length > 0 ? 8 : 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: colors.textMuted, padding: "4px 10px", textTransform: "uppercase", letterSpacing: 0.5 }}>
                  🏷 Categories
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "4px 8px" }}>
                  {suggestions.categories.map((cat, idx) => {
                    const isFocused = activeSuggestIdx === idx;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        role="option"
                        aria-selected={isFocused}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion({ kind: "category", item: cat });
                        }}
                        style={{
                          padding: "5px 11px",
                          borderRadius: 16,
                          border: `1px solid ${isFocused ? colors.saffron : colors.indigoMid}`,
                          background: isFocused ? colors.saffronLight : colors.indigoLight,
                          color: isFocused ? colors.saffron : colors.indigo,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <HighlightedText text={cat.name} query={search} />
                        {cat.count !== null && cat.count !== undefined ? ` (${cat.count})` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {suggestions.schemes.length > 0 && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: colors.textMuted, padding: "4px 10px", textTransform: "uppercase", letterSpacing: 0.5 }}>
                  🏛 Suggested Schemes
                </div>
                {suggestions.schemes.map((item, idx) => {
                  const flatIdx = suggestions.categories.length + idx;
                  const isFocused = activeSuggestIdx === flatIdx;
                  return (
                    <button
                      key={item.scheme_id}
                      type="button"
                      role="option"
                      aria-selected={isFocused}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectSuggestion({ kind: "scheme", item });
                      }}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "8px 10px",
                        border: "none",
                        borderRadius: 8,
                        background: isFocused ? colors.indigoLight : "transparent",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: colors.indigo, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          <HighlightedText text={item.name} query={search} />
                        </div>
                        {item.ministry && (
                          <div style={{ fontSize: 11, color: colors.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.ministry}
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
                        {item.benefits_amount && (
                          <span style={{ fontSize: 11, fontWeight: 700, color: colors.saffron }}>
                            {item.benefits_amount}
                          </span>
                        )}
                        <span style={styles.schemeBadge(colors.green, colors.greenLight)}>
                          {item.sector}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Eligibility Checker Filter Bar */}
      {hasProfileData && !loading && activeSchemes.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14, alignItems: "center" }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: colors.indigo }}>
            🔍 Eligibility Checker:
          </span>
          {[
            { id: "all", label: recommendOnly ? "Recommended" : `All (${activeSchemes.length})`, color: colors.indigo, bg: colors.indigoLight },
            { id: "eligible", label: `✓ Eligible (${eligibleCount})`, color: colors.green, bg: colors.greenLight },
            { id: "partial", label: `⚠ Unverified / Partial (${partialCount})`, color: colors.saffron, bg: colors.saffronLight },
            { id: "not_eligible", label: `✕ Not Eligible (${notEligibleCount})`, color: colors.danger, bg: colors.dangerLight },
          ].map((pill) => {
            const active = eligibilityFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setEligibilityFilter(pill.id)}
                style={{
                  border: `1px solid ${active ? pill.color : colors.border}`,
                  background: active ? pill.bg : colors.white,
                  color: active ? pill.color : colors.textSecondary,
                  borderRadius: 20,
                  padding: "5px 12px",
                  fontSize: 12,
                  fontWeight: active ? 700 : 500,
                  cursor: "pointer",
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Sector tabs */}
      <div style={styles.tabRow}>
        {sectors.map((s) => (
          <button key={s} style={styles.tab(sector === s)} onClick={() => setSector(s)}>{s}</button>
        ))}
      </div>

      {/* Official Government Portals Bar */}
      {portals.length > 0 && (
        <div style={{ ...styles.card, padding: "12px 16px", marginBottom: 18, background: "#f8fafc" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: colors.indigo }}>
                🌐 Official Government Portals ({portals.length})
              </span>
              <select
                aria-label="Filter by government portal"
                value={sourcePortal}
                onChange={(e) => setSourcePortal(e.target.value)}
                style={{ ...styles.select, width: "auto", padding: "5px 10px", fontSize: 12 }}
              >
                <option value="All">All Websites</option>
                {portals.map((p) => (
                  <option key={p.source_id} value={p.source_id}>
                    {p.name} ({p.schemes_count || 0})
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={() => setShowPortals((v) => !v)}
                style={{
                  background: colors.white, border: `1px solid ${colors.border}`,
                  borderRadius: 6, padding: "5px 10px", fontSize: 12, fontWeight: 600,
                  color: colors.indigo, cursor: "pointer",
                }}
              >
                {showPortals ? "Hide Websites ▲" : "View All 15 Websites ▼"}
              </button>
              <button
                type="button"
                onClick={handleSyncPortals}
                disabled={syncing}
                style={{
                  background: colors.indigo, border: "none",
                  borderRadius: 6, padding: "5px 12px", fontSize: 12, fontWeight: 600,
                  color: "#fff", cursor: syncing ? "wait" : "pointer", opacity: syncing ? 0.7 : 1,
                }}
              >
                {syncing ? "Syncing…" : "⟳ Sync Portals"}
              </button>
            </div>
          </div>

          {showPortals && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 8, marginTop: 12 }}>
              {portals.map((p) => {
                const selected = sourcePortal === p.source_id;
                return (
                  <div
                    key={p.source_id}
                    style={{
                      background: selected ? colors.indigoLight : colors.white,
                      border: `1px solid ${selected ? colors.indigo : colors.border}`,
                      borderRadius: 8, padding: "8px 10px",
                      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSourcePortal(selected ? "All" : p.source_id)}
                      style={{
                        background: "none", border: "none", padding: 0, textAlign: "left",
                        cursor: "pointer", flex: 1, minWidth: 0,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: colors.indigo, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: 11, color: colors.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {p.url} · {p.schemes_count || 0} schemes
                      </div>
                    </button>
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      title={`Open ${p.url}`}
                      style={{ fontSize: 13, color: colors.saffron, textDecoration: "none", fontWeight: 700, flexShrink: 0 }}
                    >
                      ↗
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div style={{ textAlign: "center", padding: "48px 24px", color: colors.textMuted }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⟳</div>
          <div>Loading schemes…</div>
        </div>
      )}

      {/* Scheme cards */}
      {!loading && displaySchemes.map((scheme) => {
        const docStates = getSchemeDocStates(scheme);
        const readyCount = docStates.filter((d) => d.status === "ready").length;
        const pendingCount = docStates.length - readyCount;
        const readinessPct = docStates.length > 0 ? Math.round((readyCount / docStates.length) * 100) : 0;
        const score = scheme.matchScore ?? scheme.match ?? 0;
        const isExpanded = expanded === scheme.scheme_id;
        const applyUrl = scheme.apply_url || scheme.application_url || scheme.official_url;
        const applyHost = (() => {
          try { return new URL(applyUrl).hostname.replace(/^www\./, ""); } catch { return "Official Website"; }
        })();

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
                  {scheme.official_url && (
                    <a
                      href={scheme.official_url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ ...styles.schemeBadge(colors.indigo, colors.indigoLight), textDecoration: "none" }}
                    >
                      🌐 {(() => { try { return new URL(scheme.official_url).hostname.replace(/^www\./, ""); } catch { return scheme.source_portal || "Official Portal"; } })()} ↗
                    </a>
                  )}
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
                  <div style={{ marginTop: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      {scheme.eligibilityStatus && (
                        <span style={{
                          padding: "3px 10px",
                          borderRadius: 16,
                          fontSize: 12,
                          fontWeight: 800,
                          background:
                            scheme.eligibilityStatus === "eligible"
                              ? colors.greenLight
                              : scheme.eligibilityStatus === "partial"
                              ? colors.saffronLight
                              : colors.dangerLight,
                          color:
                            scheme.eligibilityStatus === "eligible"
                              ? colors.green
                              : scheme.eligibilityStatus === "partial"
                              ? colors.saffron
                              : colors.danger,
                        }}>
                          {scheme.eligibilityStatus === "eligible"
                            ? "✓ Eligible"
                            : scheme.eligibilityStatus === "partial"
                            ? "⚠ Missing Profile Info"
                            : "✕ Not Eligible"}
                        </span>
                      )}
                      <span style={{
                        padding: "3px 10px",
                        borderRadius: 16,
                        fontSize: 12,
                        fontWeight: 800,
                        background: score >= 75 ? colors.greenLight : score >= 55 ? colors.saffronLight : colors.indigoLight,
                        color: score >= 75 ? colors.green : score >= 55 ? colors.saffron : colors.indigo,
                      }}>
                        {score}% Match · {scheme.recommendTier || (score >= 75 ? "Highly Recommended" : score >= 55 ? "Good Match" : "Partial Match")}
                      </span>
                      <div style={styles.matchBar}>
                        <div style={styles.matchFill(score, score >= 75 ? colors.green : score >= 55 ? colors.saffron : colors.indigoMid)} />
                      </div>
                    </div>
                    {scheme.missingCriteria?.length > 0 ? (
                      <div style={{ fontSize: 12, color: colors.danger, marginTop: 6, fontWeight: 600 }}>
                        ✕ Missing condition: {scheme.missingCriteria.slice(0, 2).join(" · ")}
                      </div>
                    ) : scheme.unverifiedCriteria?.length > 0 ? (
                      <div style={{ fontSize: 12, color: colors.saffron, marginTop: 6, fontWeight: 600 }}>
                        ⚠ Needs verification: {scheme.unverifiedCriteria.slice(0, 2).join(" · ")}
                      </div>
                    ) : scheme.matchReasons?.length > 0 ? (
                      <div style={{ fontSize: 12, color: colors.green, marginTop: 6 }}>
                        ✓ {scheme.matchReasons.slice(0, 2).join(" · ")}
                      </div>
                    ) : null}
                  </div>
                )}

                {/* Easy-to-understand summary shown automatically in Accessibility Mode */}
                {accessibilityMode && (scheme.description_simple || scheme.description) && (
                  <div style={{
                    marginTop: 10,
                    background: "#FFF8F0",
                    border: `2px solid ${colors.saffronMid}`,
                    borderRadius: 10,
                    padding: "10px 14px",
                    fontSize: 15,
                    color: colors.textPrimary,
                    lineHeight: 1.6,
                  }}>
                    <strong style={{ color: colors.indigo }}>💡 In Simple Words:</strong>{" "}
                    {scheme.description_simple || scheme.description}
                  </div>
                )}

                {/* Document Readiness Summary Pill */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-label={`Document checklist for ${scheme.name}: ${readyCount} of ${docStates.length} ready, ${pendingCount} pending`}
                    onClick={() => setExpanded(isExpanded ? null : scheme.scheme_id)}
                    style={{
                      border: `1px solid ${pendingCount === 0 ? colors.green : colors.indigoMid}`,
                      background: pendingCount === 0 ? colors.greenLight : colors.indigoLight,
                      color: pendingCount === 0 ? colors.green : colors.indigo,
                      borderRadius: 16,
                      padding: "4px 10px",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <span>📋 Documents: {readyCount}/{docStates.length} Ready</span>
                    {pendingCount > 0 && (
                      <span style={{ color: colors.saffron }}>· {pendingCount} Pending</span>
                    )}
                    <span>{isExpanded ? "▴" : "▾"}</span>
                  </button>
                  <div style={{ width: 90, height: 6, background: colors.border, borderRadius: 4, overflow: "hidden" }}>
                    <div style={{
                      width: `${readinessPct}%`,
                      height: "100%",
                      background: pendingCount === 0 ? colors.green : colors.saffron,
                      transition: "width 0.25s ease",
                    }} />
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
                {scheme.status && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div style={styles.statusDot(scheme.statusColor || colors.textMuted)} />
                    <span style={{ fontSize: 12, color: scheme.statusColor || colors.textMuted, fontWeight: 600 }}>{scheme.status}</span>
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {applyUrl && (
                    <a
                      href={applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        ...styles.btnPrimary,
                        textDecoration: "none",
                        padding: "8px 16px",
                        fontSize: 13,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                      title={`Open registration form: ${applyUrl}`}
                    >
                      Apply / Registration Form ↗
                    </a>
                  )}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-label={`${isExpanded ? "Hide" : "View"} eligibility reasons and document checklist for ${scheme.name}`}
                    style={{
                      ...styles.btnSecondary,
                      background: colors.white,
                      color: colors.indigo,
                      border: `1px solid ${colors.indigoMid}`,
                      padding: "8px 14px",
                      fontSize: 13,
                    }}
                    onClick={() => setExpanded(isExpanded ? null : scheme.scheme_id)}
                  >
                    {isExpanded ? "Hide details ↑" : accessibilityMode ? "See Details & Checklist ↓" : "View details ↓"}
                  </button>
                </div>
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

                {/* Eligibility Checker with Reasons */}
                {hasProfileData && (scheme.eligibilitySummary || scheme.conditionChecks?.length > 0 || scheme.matchReasons?.length > 0 || scheme.missingCriteria?.length > 0) && (
                  <div style={{
                    background:
                      scheme.eligibilityStatus === "not_eligible"
                        ? "#fff7f7"
                        : scheme.eligibilityStatus === "partial"
                        ? "#fffaf2"
                        : "#f4fbf7",
                    border: `1px solid ${
                      scheme.eligibilityStatus === "not_eligible"
                        ? colors.danger
                        : scheme.eligibilityStatus === "partial"
                        ? colors.saffronMid
                        : colors.green
                    }`,
                    borderRadius: 10,
                    padding: "14px 16px",
                    marginBottom: 16,
                  }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: colors.indigo }}>
                        🔍 Eligibility Checker &amp; Reasons
                      </div>
                      <span style={styles.schemeBadge(
                        scheme.eligibilityStatus === "eligible"
                          ? colors.green
                          : scheme.eligibilityStatus === "partial"
                          ? colors.saffron
                          : colors.danger,
                        scheme.eligibilityStatus === "eligible"
                          ? colors.greenLight
                          : scheme.eligibilityStatus === "partial"
                          ? colors.saffronLight
                          : colors.dangerLight
                      )}>
                        {scheme.eligibilityStatus === "eligible"
                          ? "✓ All Checked Conditions Met"
                          : scheme.eligibilityStatus === "partial"
                          ? "⚠ Incomplete Profile Info"
                          : "✕ Unmet Eligibility Condition(s)"}
                      </span>
                    </div>

                    {scheme.eligibilitySummary && (
                      <div style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color:
                          scheme.eligibilityStatus === "not_eligible"
                            ? colors.danger
                            : scheme.eligibilityStatus === "partial"
                            ? colors.saffron
                            : colors.green,
                        marginBottom: 10,
                        lineHeight: 1.5,
                      }}>
                        {scheme.eligibilitySummary}
                      </div>
                    )}

                    {scheme.conditionChecks?.length > 0 && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {scheme.conditionChecks.map((chk, idx) => {
                          const isMet = chk.status === "met";
                          const isMissing = chk.status === "missing";
                          return (
                            <div
                              key={chk.id || idx}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                                gap: 8,
                                padding: "8px 10px",
                                borderRadius: 8,
                                background: colors.white,
                                border: `1px solid ${
                                  isMet ? "#ccebd9" : isMissing ? "#f5c6c2" : colors.saffronMid
                                }`,
                                fontSize: 12,
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 200 }}>
                                <span style={{
                                  fontWeight: 800,
                                  color: isMet ? colors.green : isMissing ? colors.danger : colors.saffron,
                                }}>
                                  {isMet ? "✓" : isMissing ? "✕" : "⏳"}
                                </span>
                                <div>
                                  <strong style={{ color: colors.indigo }}>{chk.label}:</strong>{" "}
                                  <span style={{ color: colors.textSecondary }}>{chk.explanation}</span>
                                </div>
                              </div>
                              <div style={{ display: "flex", gap: 10, fontSize: 11, color: colors.textMuted }}>
                                <span>Required: <strong style={{ color: colors.textPrimary }}>{chk.requiredValue}</strong></span>
                                <span>Yours: <strong style={{ color: isMissing ? colors.danger : isMet ? colors.green : colors.saffron }}>{chk.userValue}</strong></span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(scheme.eligibilityStatus === "partial" || scheme.eligibilityStatus === "not_eligible") && (
                      <div style={{ marginTop: 10, display: "flex", gap: 12, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => setPage("profile")}
                          style={{
                            background: "none",
                            border: "none",
                            color: colors.indigo,
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                            padding: 0,
                          }}
                        >
                          ✏️ Update Profile Details to Re-check Eligibility →
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {scheme.eligibility_text && (
                  <div style={{ marginBottom: 12, fontSize: 13, color: colors.textSecondary, lineHeight: 1.5 }}>
                    <strong style={{ color: colors.indigo }}>Official Eligibility Criteria:</strong> {scheme.eligibility_text}
                  </div>
                )}

                {/* Personalized Document Checklist */}
                <div style={{
                  background: "#f8fafc",
                  border: `1px solid ${colors.border}`,
                  borderRadius: 10,
                  padding: "14px 16px",
                  marginBottom: 16,
                }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: colors.indigo }}>
                        📋 Personalized Document Checklist
                      </div>
                      <div style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                        Mark each required document as <strong>Ready</strong> or <strong>Pending</strong> for your application.
                      </div>
                    </div>
                    <span style={styles.schemeBadge(
                      pendingCount === 0 ? colors.green : colors.saffron,
                      pendingCount === 0 ? colors.greenLight : colors.saffronLight
                    )}>
                      {readyCount} of {docStates.length} Ready
                    </span>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {docStates.map((doc) => {
                      const isReady = doc.status === "ready";
                      const key = `${scheme.scheme_id}::${doc.name}`;
                      const isSaving = savingDocKey === key;

                      return (
                        <div
                          key={doc.name}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                            flexWrap: "wrap",
                            padding: "8px 12px",
                            borderRadius: 8,
                            background: isReady ? colors.greenLight : colors.white,
                            border: `1px solid ${isReady ? colors.green : colors.border}`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 180 }}>
                            <span style={{ fontSize: 15 }}>{isReady ? "✅" : "📄"}</span>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 600, color: colors.textPrimary }}>
                                {doc.name}
                              </div>
                              {doc.autoDetected && (
                                <div style={{ fontSize: 11, color: colors.green }}>
                                  Auto-detected from your saved profile / uploaded documents
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleSetDocStatus(scheme.scheme_id, doc.name, "ready")}
                              style={{
                                padding: "5px 11px",
                                borderRadius: 6,
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                                border: `1px solid ${isReady ? colors.green : colors.border}`,
                                background: isReady ? colors.green : colors.white,
                                color: isReady ? "#fff" : colors.textSecondary,
                              }}
                            >
                              ✓ Ready
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleSetDocStatus(scheme.scheme_id, doc.name, "pending")}
                              style={{
                                padding: "5px 11px",
                                borderRadius: 6,
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                                border: `1px solid ${!isReady ? colors.saffron : colors.border}`,
                                background: !isReady ? colors.saffronLight : colors.white,
                                color: !isReady ? colors.saffron : colors.textSecondary,
                              }}
                            >
                              ⏳ Pending
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {pendingCount > 0 && (
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12, paddingTop: 10, borderTop: `1px dashed ${colors.border}` }}>
                      <button
                        type="button"
                        onClick={() => setPage("form-filler")}
                        style={{
                          background: "none",
                          border: "none",
                          color: colors.indigo,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        📁 Upload Documents in AI Auto Form Filler →
                      </button>
                      <button
                        type="button"
                        onClick={() => setPage("centers")}
                        style={{
                          background: "none",
                          border: "none",
                          color: colors.saffron,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        🏛 Find Nearby e-Sevai Center for Missing Certificates →
                      </button>
                    </div>
                  )}
                </div>

                {/* Application process */}
                {scheme.application_process && (
                  <div style={{ marginBottom: 16, padding: "10px 14px", background: colors.indigoLight, borderRadius: 8, fontSize: 13, color: colors.textSecondary, lineHeight: 1.6 }}>
                    <div style={{ fontWeight: 600, color: colors.indigo, marginBottom: 4 }}>How to apply</div>
                    {scheme.application_process}
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {applyUrl && (
                    <a
                      href={applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        ...styles.btnPrimary,
                        textDecoration: "none",
                        background: "linear-gradient(135deg, #FF6B00 0%, #FF9E00 100%)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        boxShadow: "0 2px 6px rgba(255,107,0,0.3)",
                        padding: "10px 20px",
                        borderRadius: 8,
                        fontWeight: 700,
                        color: "#fff",
                      }}
                    >
                      Open Registration Form ({applyHost}) ↗
                    </a>
                  )}
                  {scheme.official_url && scheme.official_url !== applyUrl && (
                    <a
                      href={scheme.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ ...styles.btnSecondary, textDecoration: "none", background: "#fff", color: colors.textSecondary, border: `1px solid ${colors.border}`, display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 16px", fontSize: 13 }}
                    >
                      Official Info Portal ↗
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
