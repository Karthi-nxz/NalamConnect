import { useState, useEffect } from "react";
import { colors, styles } from "../constants";
import { fetchSchemeStats } from "../api/schemes-api";

export default function HomePage({ setPage }) {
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

  return (
    <div>
      <div style={styles.hero}>
        <p style={styles.heroEyebrow}>Tamil Nadu Government</p>
        <h1 style={styles.heroTitle}>Discover Tamil Nadu Government Welfare Schemes Tailored for You</h1>
        <p style={styles.heroSub}>
          NalamConnect analyses your profile against 200+ Tamil Nadu welfare schemes and guides you through the application — in Tamil and English.
        </p>
        <div style={styles.heroCta}>
          <button style={styles.btnPrimary} onClick={() => setPage("profile")}>Check my eligibility →</button>
          <button style={styles.btnSecondary} onClick={() => setPage("chat")}>Chat with assistant</button>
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
              <div style={{ fontWeight: 700, fontSize: 17, color: colors.indigo }}>Start in under 3 minutes</div>
              <div style={{ fontSize: 14, color: colors.textSecondary, marginTop: 4 }}>
                Answer a few quick questions about your family, income and location — get your personalised Tamil Nadu scheme list instantly.
              </div>
            </div>
            <button style={styles.btnPrimary} onClick={() => setPage("profile")}>Build my profile →</button>
          </div>
        </div>
      </div>
    </div>
  );
}
