import { useState, useEffect } from "react";
import { colors, styles } from "../constants";
import { fetchSchemeStats } from "../api/schemes-api";

export default function HomePage({
  setPage,
  authUser,
  profile,
  profileExists,
  profileCompletion,
  profileLoading,
  accessibilityMode = false,
  onToggleAccessibility,
}) {
  const [stats, setStats] = useState({
    total: "200+", departments: 38, languages: "Tamil", accuracy: "94%"
  });

  useEffect(() => {
    fetchSchemeStats()
      .then((data) => {
        if (data) {
          setStats({
            total: data.total ? `${data.total.toLocaleString("en-IN")}+` : "200+",
            departments: 38,
            languages: "Tamil",
            accuracy: "94%",
          });
        }
      })
      .catch(() => {}); // keep defaults if server offline
  }, []);

  const features = [
    { icon: "🤖", title: "AI-Powered Eligibility Matching", desc: "Our AI analyses your profile against 200+ Tamil Nadu welfare schemes to find the ones you qualify for.", bg: colors.indigoLight },
    { icon: "🗣️", title: "Tamil Voice Support", desc: "Speak in Tamil to our assistant — ask questions and get answers via speech-to-text and text-to-speech.", bg: colors.saffronLight },
    { icon: "📋", title: "Smart Document Checklist", desc: "Know exactly which documents you need for each scheme — no more repeated rejections.", bg: colors.greenLight },
    { icon: "📡", title: "Official TN Government Data", desc: "Scheme data sourced directly from Tamil Nadu Government portals, TNeGA, and e-Sevai — always accurate.", bg: "#F0EAF8" },
  ];

  const completionPct = profileCompletion?.percentage ?? 0;
  const isComplete = Boolean(profileCompletion?.isComplete);

  return (
    <div>
      <div style={styles.hero}>
        <p style={styles.heroEyebrow}>Tamil Nadu Government</p>
        <h1 style={styles.heroTitle}>Discover Tamil Nadu Government Welfare Schemes Tailored for You</h1>
        <p style={styles.heroSub}>
          NalamConnect analyses your profile against 200+ Tamil Nadu welfare schemes and guides you through the application — in Tamil and English.
        </p>
        <div style={styles.heroCta}>
          <button style={styles.btnPrimary} onClick={() => setPage(isComplete ? "schemes" : "profile")}>
            {isComplete ? "View matched schemes →" : "Complete my profile →"}
          </button>
          <button style={styles.btnSecondary} onClick={() => setPage("chat")}>Chat with assistant</button>
          {onToggleAccessibility && (
            <button
              type="button"
              onClick={onToggleAccessibility}
              aria-pressed={accessibilityMode}
              style={{
                ...styles.btnSecondary,
                background: accessibilityMode ? "#1B7A4A" : "rgba(255,255,255,0.16)",
                border: `1px solid ${accessibilityMode ? "#A7F3D0" : "rgba(255,255,255,0.4)"}`,
              }}
            >
              ♿ {accessibilityMode ? "Accessibility Mode: ON" : "Turn On Easy Read Mode"}
            </button>
          )}
        </div>
      </div>

      <div style={styles.statsStrip}>
        {[
          { n: stats.total, l: "Tamil Nadu Welfare Schemes" },
          { n: `${stats.departments}`, l: "Government Departments" },
          { n: "AI-Powered", l: "Eligibility Matching" },
          { n: "Tamil", l: "Voice Support" },
        ].map((s) => (
          <div key={s.l} style={styles.stat}>
            <div style={styles.statNum}>{s.n}</div>
            <div style={styles.statLabel}>{s.l}</div>
          </div>
        ))}
      </div>

      <div style={{ ...styles.page }}>
        {/* Saved Profile Dashboard Section */}
        {authUser && (
          <div style={{
            ...styles.card,
            marginBottom: 28,
            border: `1px solid ${isComplete ? colors.green : colors.saffronMid}`,
            background: colors.white,
          }}>
            {profileLoading ? (
              <div style={{ display: "flex", alignItems: "center", gap: 10, color: colors.textSecondary, fontSize: 14 }}>
                <span>⟳</span>
                <span>Loading your saved profile…</span>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
                    <span style={{ fontWeight: 800, fontSize: 17, color: colors.indigo }}>
                      {profile?.name || authUser.name || "Your Profile"}
                    </span>
                    <span style={{
                      padding: "3px 10px",
                      borderRadius: 20,
                      fontSize: 11,
                      fontWeight: 700,
                      background: isComplete ? colors.greenLight : colors.saffronLight,
                      color: isComplete ? colors.green : colors.saffron,
                    }}>
                      {isComplete ? `✓ Profile Saved (${completionPct}%)` : `Profile ${completionPct}% Complete`}
                    </span>
                  </div>

                  <div style={{ fontSize: 13, color: colors.textSecondary, display: "flex", flexWrap: "wrap", gap: 14, marginBottom: 10 }}>
                    <span>📱 {authUser.phone || profile?.mobile}</span>
                    {profile?.district && <span>📍 {profile.taluk ? `${profile.taluk}, ` : ""}{profile.district}</span>}
                    {profile?.education && <span>🎓 {profile.education}</span>}
                    {profile?.occupation && <span>💼 {profile.occupation}</span>}
                    {profile?.annual_income !== undefined && profile?.annual_income !== null && profile?.annual_income !== "" && (
                      <span>💰 ₹{Number(profile.annual_income).toLocaleString("en-IN")}/yr</span>
                    )}
                  </div>

                  <div style={{ maxWidth: 340 }}>
                    <div style={{ height: 6, background: colors.border, borderRadius: 4, overflow: "hidden" }}>
                      <div style={{
                        height: "100%",
                        width: `${completionPct}%`,
                        background: isComplete ? colors.green : colors.saffron,
                        transition: "width 0.3s ease",
                      }} />
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    style={{
                      ...styles.btnSecondary,
                      background: colors.indigoLight,
                      color: colors.indigo,
                      border: `1px solid ${colors.indigoMid}`,
                      padding: "10px 18px",
                      fontSize: 13,
                    }}
                    onClick={() => setPage("profile")}
                  >
                    {profileExists ? "✏️ Edit Profile" : "➕ Create Profile"}
                  </button>
                  {profileExists && (
                    <button
                      type="button"
                      style={{ ...styles.btnPrimary, padding: "10px 18px", fontSize: 13 }}
                      onClick={() => setPage("schemes")}
                    >
                      Matched Schemes →
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {accessibilityMode && (
          <section
            aria-label="Simple 3-step guide"
            style={{
              ...styles.card,
              marginBottom: 24,
              background: "#FFF8F0",
              border: `2px solid ${colors.saffron}`,
            }}
          >
            <h2 style={{ ...styles.sectionTitle, marginBottom: 12 }}>
              ♿ Easy Read Guide: 3 Simple Steps
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
              <button
                type="button"
                onClick={() => setPage("profile")}
                style={{ ...styles.card, marginBottom: 0, textAlign: "left", cursor: "pointer", border: `2px solid ${colors.indigoMid}` }}
              >
                <div style={{ fontWeight: 800, color: colors.indigo, marginBottom: 4 }}>Step 1: Add Your Details</div>
                <div style={{ color: colors.textSecondary }}>Enter your age, income, and district—or upload Aadhaar/ID in Form Filler.</div>
              </button>
              <button
                type="button"
                onClick={() => setPage("schemes")}
                style={{ ...styles.card, marginBottom: 0, textAlign: "left", cursor: "pointer", border: `2px solid ${colors.indigoMid}` }}
              >
                <div style={{ fontWeight: 800, color: colors.indigo, marginBottom: 4 }}>Step 2: Check Schemes</div>
                <div style={{ color: colors.textSecondary }}>See why you qualify, missing conditions, and mark required documents Ready.</div>
              </button>
              <button
                type="button"
                onClick={() => setPage("centers")}
                style={{ ...styles.card, marginBottom: 0, textAlign: "left", cursor: "pointer", border: `2px solid ${colors.indigoMid}` }}
              >
                <div style={{ fontWeight: 800, color: colors.indigo, marginBottom: 4 }}>Step 3: Apply or Visit Office</div>
                <div style={{ color: colors.textSecondary }}>Open the registration form or find your nearest e-Sevai / welfare office.</div>
              </button>
            </div>
          </section>
        )}

        <h2 style={styles.sectionTitle}>How it works</h2>
        <div style={styles.cardGrid}>
          {features.map((f) => (
            <div key={f.title} style={styles.featureCard}>
              <div style={styles.featureIcon(f.bg)}>{f.icon}</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: colors.indigo }}>{f.title}</div>
              <div style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 1.5 }}>{f.desc}</div>
            </div>
          ))}
        </div>

        <div style={{ ...styles.card, marginTop: 32, background: colors.indigoLight, border: `1px solid ${colors.indigoMid}` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, color: colors.indigo }}>
                {profileExists ? "Your profile is saved and synced" : "Start in under 3 minutes"}
              </div>
              <div style={{ fontSize: 14, color: colors.textSecondary, marginTop: 4 }}>
                {profileExists
                  ? "Update your personal, education, employment, or family details anytime to refine your Tamil Nadu scheme recommendations."
                  : "Answer a few quick questions about your family, income and location — get your personalised Tamil Nadu scheme list instantly."}
              </div>
            </div>
            <button style={styles.btnPrimary} onClick={() => setPage("profile")}>
              {profileExists ? "Edit my profile →" : "Build my profile →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
