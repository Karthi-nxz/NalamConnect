import { useState, useEffect, useCallback } from "react";
import {
  fetchSyncStatus, triggerSync, fetchSyncLogs,
  fetchDataSources, fetchSchemeStats, fetchNotifications, markAllNotificationsRead,
  fetchGovApplications, updateGovApplication
} from "../api/schemes-api";
import { colors, styles } from "../constants";

// ─── Helper ──────────────────────────────────────────────────────────────────
function formatDate(str) {
  if (!str) return "Never";
  try {
    return new Date(str).toLocaleString("en-IN", {
      day: "numeric", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch { return str; }
}

function timeAgo(str) {
  if (!str) return "Never";
  const diff = Date.now() - new Date(str).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const map = {
    ok:       { color: "#16a34a", bg: "#dcfce7", label: "Online" },
    error:    { color: "#dc2626", bg: "#fee2e2", label: "Error" },
    unknown:  { color: "#9ca3af", bg: "#f3f4f6", label: "Unknown" },
    disabled: { color: "#6b7280", bg: "#f3f4f6", label: "Disabled" },
    running:  { color: "#f59e0b", bg: "#fef3c7", label: "Running" },
    success:  { color: "#16a34a", bg: "#dcfce7", label: "Success" },
    skipped:  { color: "#6b7280", bg: "#f3f4f6", label: "Skipped" },
  };
  const s = map[status] || map.unknown;
  return (
    <span style={{
      padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700,
      letterSpacing: 0.5, color: s.color, background: s.bg, display: "inline-flex", alignItems: "center", gap: 4,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: s.color, display: "inline-block" }} />
      {s.label}
    </span>
  );
}

// ─── Animated Sync Ring ───────────────────────────────────────────────────────
function SyncRing({ inProgress }) {
  return (
    <div style={{
      width: 80, height: 80, borderRadius: "50%",
      border: `6px solid ${colors.indigoLight}`,
      borderTopColor: inProgress ? colors.saffron : colors.green,
      animation: inProgress ? "spin 1s linear infinite" : "none",
      display: "flex", alignItems: "center", justifyContent: "center",
      flexShrink: 0,
    }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <span style={{ fontSize: 24 }}>{inProgress ? "⟳" : "✓"}</span>
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ icon, label, value, color, bg, sub }) {
  return (
    <div style={{
      background: "#fff", borderRadius: 16, padding: "20px 24px",
      border: `1px solid ${colors.border}`,
      boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
      display: "flex", flexDirection: "column", gap: 4,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10, background: bg,
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18,
        }}>{icon}</div>
        <div style={{ fontSize: 12, color: colors.textMuted, fontWeight: 500 }}>{label}</div>
      </div>
      <div style={{ fontSize: 32, fontWeight: 800, color: color || colors.indigo, lineHeight: 1.1 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: colors.textMuted }}>{sub}</div>}
    </div>
  );
}

// ─── Source Health Card ───────────────────────────────────────────────────────
function SourceCard({ source }) {
  const statusColors = {
    ok: "#16a34a", error: "#dc2626", unknown: "#9ca3af", disabled: "#9ca3af",
  };
  return (
    <div style={{
      background: "#fff", borderRadius: 12, padding: "14px 18px",
      border: `1px solid ${colors.border}`,
      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 10, height: 10, borderRadius: "50%",
          background: statusColors[source.status] || "#9ca3af",
          flexShrink: 0,
          boxShadow: source.status === "ok" ? "0 0 6px #16a34a66" : "none",
        }} />
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, color: colors.indigo }}>{source.name}</div>
          {source.url && (
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: 11, color: colors.saffron, textDecoration: "none", display: "block", marginTop: 2 }}
            >
              {source.url} ↗
            </a>
          )}
          <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{source.type === "api" ? "🔌 Official API" : "🌐 Web Scraping"}</div>
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <StatusBadge status={source.status} />
        <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>
          {source.schemes_count || 0} schemes · {timeAgo(source.last_success_at)}
        </div>
      </div>
    </div>
  );
}

// ─── Sync Log Row ─────────────────────────────────────────────────────────────
function SyncLogRow({ log }) {
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "1fr 100px 80px 80px 80px 80px 100px",
      gap: 8, padding: "10px 0", borderBottom: `1px solid ${colors.border}`,
      fontSize: 12, alignItems: "center",
    }}>
      <div>
        <div style={{ fontWeight: 600, fontSize: 12, color: colors.indigo }}>
          {log.sync_type?.charAt(0).toUpperCase() + log.sync_type?.slice(1)} Sync
        </div>
        <div style={{ color: colors.textMuted, fontSize: 11 }}>{formatDate(log.started_at)}</div>
      </div>
      <StatusBadge status={log.status} />
      <div style={{ textAlign: "center", color: colors.textSecondary }}>{log.schemes_found || 0}</div>
      <div style={{ textAlign: "center", color: "#16a34a", fontWeight: 600 }}>{log.schemes_added || 0}</div>
      <div style={{ textAlign: "center", color: colors.saffron, fontWeight: 600 }}>{log.schemes_updated || 0}</div>
      <div style={{ textAlign: "center", color: colors.textMuted }}>{log.schemes_archived || 0}</div>
      <div style={{ color: colors.textMuted }}>
        {log.completed_at
          ? `${Math.round((new Date(log.completed_at) - new Date(log.started_at)) / 1000)}s`
          : "—"}
      </div>
    </div>
  );
}

// ─── Notification Item ────────────────────────────────────────────────────────
function NotificationItem({ notif }) {
  const icons = {
    new_scheme: "🆕", scheme_updated: "🔄", scheme_archived: "⚠️",
  };
  return (
    <div style={{
      padding: "12px 16px", borderRadius: 10,
      background: notif.is_read ? "#fff" : colors.indigoLight,
      border: `1px solid ${notif.is_read ? colors.border : colors.indigoMid}`,
      marginBottom: 8,
    }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <span style={{ fontSize: 18, flexShrink: 0 }}>{icons[notif.type] || "📢"}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: colors.indigo }}>{notif.title}</div>
          <div style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2, lineHeight: 1.5 }}>{notif.message}</div>
          <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 4 }}>{timeAgo(notif.created_at)}</div>
        </div>
        {!notif.is_read && (
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: colors.saffron, flexShrink: 0, marginTop: 4 }} />
        )}
      </div>
    </div>
  );
}

// ─── Main Admin Page ──────────────────────────────────────────────────────────
export default function AdminPage() {
  const [tab, setTab] = useState("overview");
  const [syncStatus, setSyncStatus] = useState(null);
  const [syncLogs, setSyncLogs] = useState([]);
  const [sources, setSources] = useState([]);
  const [stats, setStats] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const [syncTriggered, setSyncTriggered] = useState(false);
  const [error, setError] = useState(null);

  // Government database sandbox state
  const [govApps, setGovApps] = useState([]);
  const [newGovApp, setNewGovApp] = useState({ application_number: "", scheme_name: "", status: "Under Review", remarks: "" });

  const load = useCallback(async () => {
    try {
      const [status, logs, srcs, st, notifs, govData] = await Promise.allSettled([
        fetchSyncStatus(),
        fetchSyncLogs(10),
        fetchDataSources(),
        fetchSchemeStats(),
        fetchNotifications(),
        fetchGovApplications(),
      ]);

      if (status.status === "fulfilled") { setSyncStatus(status.value); setServerOnline(true); }
      if (logs.status === "fulfilled")   setSyncLogs(logs.value);
      if (srcs.status === "fulfilled")   setSources(srcs.value);
      if (st.status === "fulfilled")     setStats(st.value);
      if (notifs.status === "fulfilled") {
        setNotifications(notifs.value.notifications);
        setUnreadCount(notifs.value.unreadCount);
      }
      if (govData.status === "fulfilled") {
        setGovApps(govData.value);
      }
      setError(null);
    } catch (err) {
      setError(err.message);
      setServerOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000); // refresh every 15s
    return () => clearInterval(interval);
  }, [load]);

  const handleTriggerSync = async () => {
    setSyncTriggered(true);
    await triggerSync();
    setTimeout(() => { load(); setSyncTriggered(false); }, 2000);
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setUnreadCount(0);
    setNotifications((n) => n.map((x) => ({ ...x, is_read: 1 })));
  };

  const inProgress = syncStatus?.inProgress || syncTriggered;

  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "sources", label: `Data Sources (${sources.length})` },
    { id: "logs", label: "Sync Logs" },
    { id: "notifications", label: `Notifications ${unreadCount > 0 ? `(${unreadCount})` : ""}` },
    { id: "govsandbox", label: "Gov Portal Sandbox 🗃️" },
  ];

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 28, flexWrap: "wrap", gap: 16 }}>
        <div>
          <h2 style={{ ...styles.sectionTitle, margin: 0 }}>🔧 Sync Dashboard</h2>
          <p style={{ color: colors.textSecondary, fontSize: 14, marginTop: 4 }}>
            Government Scheme Data Collection & Synchronization
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {/* Server status pill */}
          <div style={{
            display: "flex", alignItems: "center", gap: 6, padding: "6px 14px",
            borderRadius: 20, background: serverOnline ? "#dcfce7" : "#fee2e2",
            fontSize: 12, fontWeight: 600, color: serverOnline ? "#16a34a" : "#dc2626",
          }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: "currentColor",
              boxShadow: serverOnline ? "0 0 6px #16a34a66" : "none" }} />
            {serverOnline ? "Server Online" : "Server Offline"}
          </div>

          {/* Sync button */}
          <button
            onClick={handleTriggerSync}
            disabled={inProgress || !serverOnline}
            style={{
              ...styles.btnPrimary,
              padding: "9px 20px", fontSize: 13,
              opacity: (inProgress || !serverOnline) ? 0.6 : 1,
              cursor: (inProgress || !serverOnline) ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", gap: 8,
            }}
          >
            <span style={{ display: "inline-block", animation: inProgress ? "spin 1s linear infinite" : "none" }}>⟳</span>
            {inProgress ? "Syncing…" : "Sync Now"}
          </button>
        </div>
      </div>

      {/* Server offline banner */}
      {!serverOnline && !loading && (
        <div style={{
          background: "#fef3c7", border: "1px solid #fcd34d", borderRadius: 10,
          padding: "14px 18px", marginBottom: 24,
        }}>
          <div style={{ fontWeight: 700, color: "#92400e", marginBottom: 4 }}>⚠️ Backend Server Not Running</div>
          <div style={{ fontSize: 13, color: "#78350f" }}>
            Start the server with:{" "}
            <code style={{ background: "#fffbeb", padding: "2px 8px", borderRadius: 4, fontFamily: "monospace" }}>
              cd backend && npm install && npm run seed && npm start
            </code>
          </div>
        </div>
      )}

      {/* Tab nav */}
      <div style={styles.tabRow}>
        {TABS.map((t) => (
          <button key={t.id} style={styles.tab(tab === t.id)} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Overview Tab ── */}
      {tab === "overview" && (
        <div>
          {/* Sync status hero */}
          <div style={{
            background: `linear-gradient(135deg, ${colors.indigo} 0%, #2A5298 100%)`,
            borderRadius: 16, padding: "28px 32px", marginBottom: 24,
            display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap",
          }}>
            <SyncRing inProgress={inProgress} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", fontWeight: 600, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>
                Last Synchronization
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#fff" }}>
                {syncStatus?.lastLog
                  ? `${syncStatus.lastLog.sync_type?.charAt(0).toUpperCase()}${syncStatus.lastLog.sync_type?.slice(1)} Sync — ${syncStatus.lastLog.status === "success" ? "✅ Completed" : "❌ Failed"}`
                  : "No sync run yet"}
              </div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.65)", marginTop: 6 }}>
                {syncStatus?.lastLog?.completed_at ? formatDate(syncStatus.lastLog.completed_at) : "Run a sync to populate the database"}
              </div>
            </div>
            <div style={{
              background: "rgba(255,255,255,0.12)", borderRadius: 12, padding: "16px 20px",
              textAlign: "center", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.2)",
            }}>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", marginBottom: 4 }}>Next Daily Sync</div>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>
                {syncStatus?.nextScheduled?.daily
                  ? new Date(syncStatus.nextScheduled.daily).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
                  : "2:00 AM"}
              </div>
            </div>
          </div>

          {/* Scheme stats grid */}
          {stats && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 24 }}>
              <StatCard icon="📚" label="Total Schemes" value={stats.total} color={colors.indigo} bg={colors.indigoLight} sub="Active in database" />
              <StatCard icon="🆕" label="Updated This Week" value={stats.recentlyUpdated} color="#16a34a" bg="#dcfce7" sub="Last 7 days" />
              <StatCard icon="🗃️" label="Archived" value={stats.archived} color="#6b7280" bg="#f3f4f6" sub="Discontinued schemes" />
              <StatCard icon="🗺️" label="States Covered" value={stats.statesCount} color={colors.saffron} bg={colors.saffronLight} sub="All India coverage" />
              <StatCard icon="🗣️" label="Languages" value={stats.languages} color="#7c3aed" bg="#f3e8ff" sub="Supported translations" />
            </div>
          )}

          {/* Schemes by category */}
          {stats?.byCategory?.length > 0 && (
            <div style={{ ...styles.card, marginBottom: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: colors.indigo, marginBottom: 16 }}>Schemes by Sector</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {stats.byCategory.sort((a, b) => b.count - a.count).map((cat) => {
                  const pct = Math.round((cat.count / Math.max(stats.total, 1)) * 100);
                  return (
                    <div key={cat.sector} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 120, fontSize: 13, color: colors.textSecondary, flexShrink: 0 }}>{cat.sector}</div>
                      <div style={{ flex: 1, height: 8, background: colors.border, borderRadius: 4, overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${pct}%`, background: colors.saffron, borderRadius: 4, transition: "width 0.6s ease" }} />
                      </div>
                      <div style={{ width: 40, textAlign: "right", fontSize: 13, fontWeight: 700, color: colors.indigo }}>{cat.count}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Sources Tab ── */}
      {tab === "sources" && (
        <div>
          <div style={{ marginBottom: 16, fontSize: 14, color: colors.textSecondary }}>
            Live status of all government data portals. Sources are checked on every sync run.
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {sources.length === 0 ? (
              <div style={{ ...styles.card, textAlign: "center", color: colors.textMuted, padding: "40px 24px" }}>
                {loading ? "Loading sources…" : "No sources data — start the backend server"}
              </div>
            ) : (
              sources.map((s) => <SourceCard key={s.source_id} source={s} />)
            )}
          </div>
        </div>
      )}

      {/* ── Logs Tab ── */}
      {tab === "logs" && (
        <div>
          {syncLogs.length === 0 ? (
            <div style={{ ...styles.card, textAlign: "center", color: colors.textMuted, padding: "40px 24px" }}>
              {loading ? "Loading logs…" : "No sync runs yet. Click 'Sync Now' to start the first run."}
            </div>
          ) : (
            <div style={{ ...styles.card, padding: "0 24px" }}>
              {/* Table header */}
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 100px 80px 80px 80px 80px 100px",
                gap: 8, padding: "12px 0", borderBottom: `2px solid ${colors.border}`,
                fontSize: 11, fontWeight: 700, color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5,
              }}>
                <div>Run</div>
                <div>Status</div>
                <div style={{ textAlign: "center" }}>Found</div>
                <div style={{ textAlign: "center" }}>Added</div>
                <div style={{ textAlign: "center" }}>Updated</div>
                <div style={{ textAlign: "center" }}>Archived</div>
                <div>Duration</div>
              </div>
              {syncLogs.map((log) => <SyncLogRow key={log.log_id} log={log} />)}
            </div>
          )}
        </div>
      )}

      {/* ── Notifications Tab ── */}
      {tab === "notifications" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 14, color: colors.textSecondary }}>
              {unreadCount > 0 ? `${unreadCount} unread notifications` : "All caught up!"}
            </div>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllRead}
                style={{ ...styles.btnSecondary, padding: "6px 16px", fontSize: 13, background: "#fff", color: colors.textSecondary, border: `1px solid ${colors.border}` }}>
                Mark all as read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div style={{ ...styles.card, textAlign: "center", color: colors.textMuted, padding: "40px 24px" }}>
              {loading ? "Loading…" : "No notifications yet. Notifications appear when scheme data changes."}
            </div>
          ) : (
            notifications.map((n) => <NotificationItem key={n.notif_id} notif={n} />)
          )}
        </div>
      )}

      {/* ── Gov Portal Sandbox Tab ── */}
      {tab === "govsandbox" && (
        <div>
          <div style={{ marginBottom: 20, padding: "12px 16px", background: colors.indigoLight, border: `1px solid ${colors.indigoMid}`, borderRadius: 8 }}>
            <h4 style={{ margin: "0 0 6px 0", color: colors.indigo, fontSize: 14, fontWeight: 700 }}>🗃️ Government Portal Databases Sandbox</h4>
            <p style={{ margin: 0, fontSize: 12, color: colors.textSecondary, lineHeight: 1.5 }}>
              Since live government websites use CAPTCHAs and security tokens to prevent automated scraping of personal applications, Nalam Connect production uses authenticated government platforms like API Setu & DigiLocker.
              <br />
              <strong>Use this panel to simulate changes on the government portals.</strong> Set an application status here, then trigger <strong>"Sync Gov Portal"</strong> inside the Application Tracker to see Nalam Connect retrieve it in real time!
            </p>
          </div>

          <div style={styles.card}>
            <h4 style={{ margin: "0 0 16px 0", color: colors.indigo, fontSize: 15, fontWeight: 700 }}>Government Application Records Database</h4>
            
            {govApps.length === 0 ? (
              <div style={{ color: colors.textMuted, fontSize: 13, fontStyle: "italic", textAlign: "center", padding: 12 }}>
                No active records on government databases. Add a new record below to get started.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {govApps.map((ga) => (
                  <div key={ga.application_number} style={{ display: "flex", alignItems: "center", gap: 12, borderBottom: `1px solid ${colors.border}`, paddingBottom: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13, color: colors.indigo }}>{ga.scheme_name}</div>
                      <div style={{ fontSize: 11, color: colors.textMuted, fontFamily: "monospace" }}>ID: {ga.application_number}</div>
                    </div>
                    
                    <div>
                      <select
                        style={{ padding: "4px 8px", borderRadius: 6, border: `1px solid ${colors.border}`, fontSize: 12, background: "#fff" }}
                        value={ga.status}
                        onChange={async (e) => {
                          const updatedApps = govApps.map((a) => a.application_number === ga.application_number ? { ...a, status: e.target.value } : a);
                          setGovApps(updatedApps);
                        }}
                      >
                        {["Applied", "Docs Submitted", "Under Review", "Approved", "Rejected", "Benefit Received"].map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ flex: 1 }}>
                      <input
                        style={{ ...styles.input, padding: "4px 8px", fontSize: 12 }}
                        value={ga.remarks || ""}
                        onChange={(e) => {
                          const updatedApps = govApps.map((a) => a.application_number === ga.application_number ? { ...a, remarks: e.target.value } : a);
                          setGovApps(updatedApps);
                        }}
                        placeholder="Official portal remarks / notes"
                      />
                    </div>

                    <button
                      onClick={async () => {
                        try {
                          await updateGovApplication(ga.application_number, ga.scheme_name, ga.status, ga.remarks);
                          alert("Government portal record updated successfully!");
                          load();
                        } catch (err) {
                          alert("Failed to update government database sandbox.");
                        }
                      }}
                      style={{ ...styles.btnPrimary, padding: "6px 12px", fontSize: 11, borderRadius: 6 }}
                    >
                      Save to Portal
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={styles.card}>
            <h4 style={{ margin: "0 0 16px 0", color: colors.indigo, fontSize: 15, fontWeight: 700 }}>Add New Government Portal Application Record</h4>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Application Number</label>
                <input
                  style={styles.input}
                  value={newGovApp.application_number}
                  onChange={(e) => setNewGovApp(prev => ({ ...prev, application_number: e.target.value }))}
                  placeholder="e.g. PMK2026TN001245"
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Scheme Name</label>
                <input
                  style={styles.input}
                  value={newGovApp.scheme_name}
                  onChange={(e) => setNewGovApp(prev => ({ ...prev, scheme_name: e.target.value }))}
                  placeholder="e.g. PM Kisan Samman Nidhi"
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Initial Government Status</label>
                <select
                  style={styles.select}
                  value={newGovApp.status}
                  onChange={(e) => setNewGovApp(prev => ({ ...prev, status: e.target.value }))}
                >
                  {["Applied", "Docs Submitted", "Under Review", "Approved", "Rejected", "Benefit Received"].map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Official Portal Remarks</label>
                <input
                  style={styles.input}
                  value={newGovApp.remarks}
                  onChange={(e) => setNewGovApp(prev => ({ ...prev, remarks: e.target.value }))}
                  placeholder="e.g. Land documents verified by village officer"
                />
              </div>
            </div>

            <button
              onClick={async () => {
                if (!newGovApp.application_number || !newGovApp.scheme_name) {
                  alert("Application ID and Scheme Name are required.");
                  return;
                }
                try {
                  await updateGovApplication(newGovApp.application_number, newGovApp.scheme_name, newGovApp.status, newGovApp.remarks);
                  alert("Added application record to government database!");
                  setNewGovApp({ application_number: "", scheme_name: "", status: "Under Review", remarks: "" });
                  load();
                } catch (err) {
                  alert("Failed to create government database sandbox record.");
                }
              }}
              style={{ ...styles.btnPrimary, padding: "8px 16px", fontSize: 13, marginTop: 8 }}
            >
              Add Gov Record
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
