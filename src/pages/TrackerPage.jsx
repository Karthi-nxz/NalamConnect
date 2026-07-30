import { useState, useEffect, useRef } from "react";
import { colors, styles } from "../constants";
import {
  fetchApplications,
  createApplication,
  updateApplication,
  uploadApplicationFile,
  deleteApplication,
  fetchSchemes,
  syncApplicationWithGovPortal,
} from "../api/schemes-api";

// ─── Helper: Split user notes from official synced remarks ────────────────────
function splitRemarks(remarks) {
  const SYNC_HEADER = "\n[Synced Note from Gov Portal]";
  if (!remarks) return { userNote: "", officialNote: "" };
  const idx = remarks.indexOf(SYNC_HEADER);
  if (idx === -1) return { userNote: remarks, officialNote: "" };
  return {
    userNote: remarks.slice(0, idx).trim(),
    officialNote: remarks.slice(idx + SYNC_HEADER.length).trim(),
  };
}

// ─── Status badge component ────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const map = {
    "Applied":          { bg: "#EEF2FF", color: "#4338CA", icon: "📋" },
    "Docs Submitted":   { bg: "#FFF7ED", color: "#C2410C", icon: "📄" },
    "Under Review":     { bg: "#FEF3C7", color: "#B45309", icon: "⏳" },
    "Verified":         { bg: "#FEF3C7", color: "#B45309", icon: "⏳" },
    "Approved":         { bg: "#DCFCE7", color: "#15803D", icon: "✅" },
    "Benefit Received": { bg: "#DCFCE7", color: "#15803D", icon: "🎉" },
    "Rejected":         { bg: "#FEE2E2", color: "#B91C1C", icon: "❌" },
  };
  const s = map[status] || { bg: "#F3F4F6", color: "#6B7280", icon: "❓" };
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700,
      background: s.bg, color: s.color, letterSpacing: 0.2,
    }}>
      {s.icon} {status}
    </span>
  );
}

// ─── Official government portal remark panel ──────────────────────────────────
function OfficialRemarkPanel({ status, officialNote }) {
  if (!officialNote) return null;

  const panelMap = {
    "Approved": {
      bg: "#F0FDF4", border: "#86EFAC", color: "#15803D",
      headerBg: "#DCFCE7", icon: "✅",
      title: "Application Approved by Government Portal",
    },
    "Benefit Received": {
      bg: "#F0FDF4", border: "#86EFAC", color: "#15803D",
      headerBg: "#DCFCE7", icon: "🎉",
      title: "Benefit Successfully Received",
    },
    "Rejected": {
      bg: "#FFF5F5", border: "#FCA5A5", color: "#B91C1C",
      headerBg: "#FEE2E2", icon: "❌",
      title: "Application Rejected by Government Portal",
    },
    "Under Review": {
      bg: "#EFF6FF", border: "#93C5FD", color: "#1D4ED8",
      headerBg: "#DBEAFE", icon: "⏳",
      title: "Application Under Government Review",
    },
    "Verified": {
      bg: "#EFF6FF", border: "#93C5FD", color: "#1D4ED8",
      headerBg: "#DBEAFE", icon: "⏳",
      title: "Application Under Government Review",
    },
    "Docs Submitted": {
      bg: "#FFF7ED", border: "#FCD34D", color: "#B45309",
      headerBg: "#FEF3C7", icon: "📄",
      title: "Documents Received by Government Portal",
    },
  };

  const p = panelMap[status] || {
    bg: "#F9FAFB", border: "#D1D5DB", color: "#374151",
    headerBg: "#F3F4F6", icon: "🏛️",
    title: "Official Government Remarks",
  };

  return (
    <div style={{
      border: `1px solid ${p.border}`, borderRadius: 10,
      overflow: "hidden", marginTop: 12,
    }}>
      <div style={{
        background: p.headerBg, padding: "8px 14px",
        display: "flex", alignItems: "center", gap: 8,
      }}>
        <span style={{ fontSize: 14 }}>{p.icon}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: p.color, letterSpacing: 0.2 }}>
          🏛️ {p.title}
        </span>
        <span style={{
          marginLeft: "auto", fontSize: 10, fontWeight: 600,
          background: p.border, color: p.color, padding: "2px 7px", borderRadius: 10
        }}>
          OFFICIAL
        </span>
      </div>
      <div style={{ background: p.bg, padding: "10px 14px" }}>
        <p style={{ margin: 0, fontSize: 13, color: p.color, lineHeight: 1.6, fontStyle: "italic" }}>
          "{officialNote}"
        </p>
      </div>
    </div>
  );
}

// ─── Status timeline component ────────────────────────────────────────────────
const stepLabels = ["Applied", "Docs Submitted", "Under Review", "Approved", "Benefit Received"];

function getStepIndex(status) {
  switch (status) {
    case "Applied":         return 1;
    case "Docs Submitted":  return 2;
    case "Under Review":
    case "Verified":
    case "Under review":    return 3;
    case "Approved":        return 4;
    case "Benefit Received":return 5;
    default:                return 0;
  }
}

function StatusTimeline({ status }) {
  const currentStep = getStepIndex(status);
  return (
    <div style={{ display: "flex", alignItems: "center", margin: "20px 0 8px" }}>
      {stepLabels.map((label, i) => {
        const done   = (i + 1) <= currentStep;
        const active = (i + 1) === currentStep;
        return (
          <div key={label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
            {i > 0 && (
              <div style={{ position: "absolute", left: 0, top: 11, width: "50%", height: 3,
                background: done || active ? colors.saffron : colors.border }} />
            )}
            {i < stepLabels.length - 1 && (
              <div style={{ position: "absolute", right: 0, top: 11, width: "50%", height: 3,
                background: (i + 1) < currentStep ? colors.saffron : colors.border }} />
            )}
            <div style={{
              width: 24, height: 24, borderRadius: "50%", zIndex: 1, boxSizing: "border-box",
              background: done ? colors.saffron : colors.border,
              display: "flex", alignItems: "center", justifyContent: "center",
              border: active ? `3px solid ${colors.saffron}` : "none",
            }}>
              {done && <span style={{ color: "#fff", fontSize: 12, fontWeight: 700 }}>✓</span>}
            </div>
            <div style={{
              fontSize: 11, marginTop: 6, textAlign: "center",
              color: done ? colors.saffron : colors.textMuted,
              fontWeight: done ? 600 : 400,
            }}>
              {label}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Main Tracker Page ────────────────────────────────────────────────────────
export default function TrackerPage() {
  const [applications, setApplications]   = useState([]);
  const [syncingIds, setSyncingIds]       = useState({});
  const [schemesList, setSchemesList]     = useState([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState(null);
  const [showAddForm, setShowAddForm]     = useState(false);
  const [formData, setFormData]           = useState({
    scheme_name: "", custom_scheme: "",
    application_number: "",
    submission_date: new Date().toISOString().split("T")[0],
    remarks: "",
  });
  const [addFile, setAddFile]             = useState(null);
  const autoSyncTriggered                 = useRef(false);

  const statusOptions = ["Applied", "Docs Submitted", "Under Review", "Approved", "Rejected", "Benefit Received"];
  const backendHost   = "http://localhost:3001";

  // ── Load data from server ──────────────────────────────────────────────────
  const loadData = async () => {
    setLoading(true);
    try {
      const [appsData, schemesData] = await Promise.all([
        fetchApplications(),
        fetchSchemes(),
      ]);
      setApplications(appsData);
      setSchemesList(schemesData);
      setError(null);
      return appsData;
    } catch (err) {
      setError("Failed to connect to backend server. Operating in offline demo mode.");
      const demo = [
        { application_id: "demo-1", scheme_name: "PM Kisan Samman Nidhi", application_number: "PMKS-2024-TN-04821", submission_date: "2025-01-12", status: "Approved",      remarks: "Verification completed.", files: [] },
        { application_id: "demo-2", scheme_name: "Ayushman Bharat PM-JAY",  application_number: "PMJAY-2024-TN-11092", submission_date: "2025-02-03", status: "Docs Submitted", remarks: "",                              files: [] },
        { application_id: "demo-3", scheme_name: "PM Awas Yojana (Gramin)", application_number: "PMAY-2025-TN-00341",  submission_date: "2025-03-18", status: "Under Review",  remarks: "Visited VAO office.",           files: [] },
      ];
      setApplications(demo);
      return demo;
    } finally {
      setLoading(false);
    }
  };

  // ── Auto-sync all active trackers on first load ────────────────────────────
  const autoSyncAll = async (apps) => {
    const active = apps.filter(
      (a) => a.application_id && !a.application_id.startsWith("demo-")
    );
    if (active.length === 0) return;

    // Mark all as syncing
    const initialSyncing = {};
    active.forEach((a) => { initialSyncing[a.application_id] = true; });
    setSyncingIds(initialSyncing);

    // Fire all sync requests in parallel
    await Promise.allSettled(
      active.map(async (a) => {
        try {
          await syncApplicationWithGovPortal(a.application_id);
        } catch { /* silently ignore individual errors */ }
        setSyncingIds((prev) => ({ ...prev, [a.application_id]: false }));
      })
    );

    // Reload once all done
    loadData();
  };

  useEffect(() => {
    (async () => {
      const apps = await loadData();
      if (!autoSyncTriggered.current) {
        autoSyncTriggered.current = true;
        autoSyncAll(apps);
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Manual sync for a single card ─────────────────────────────────────────
  const handleSyncGovPortal = async (appId) => {
    setSyncingIds((prev) => ({ ...prev, [appId]: true }));
    try {
      const result = await syncApplicationWithGovPortal(appId);
      await loadData();
      // Brief success toast using native alert (can replace with toast library)
      if (result.status) {
        // No intrusive alert — the card will update automatically
      }
    } catch {
      alert("Status synchronization requires a running backend server.");
    } finally {
      setSyncingIds((prev) => ({ ...prev, [appId]: false }));
    }
  };

  // ── Form helpers ──────────────────────────────────────────────────────────
  const handleInputChange = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleFileUploadReader = (e, callback) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => callback({ name: file.name, data: reader.result });
    reader.readAsDataURL(file);
  };

  const handleSaveApplication = async (e) => {
    e.preventDefault();
    const finalSchemeName =
      formData.scheme_name === "custom" ? formData.custom_scheme : formData.scheme_name;
    if (!finalSchemeName || !formData.application_number || !formData.submission_date) {
      alert("Please fill in all required fields.");
      return;
    }
    try {
      const result = await createApplication({
        scheme_name: finalSchemeName,
        application_number: formData.application_number,
        submission_date: formData.submission_date,
        status: "Applied",
        remarks: formData.remarks,
      });
      if (addFile && result?.data?.application_id) {
        await uploadApplicationFile(result.data.application_id, addFile.name, addFile.data);
      }
      setFormData({ scheme_name: "", custom_scheme: "", application_number: "", submission_date: new Date().toISOString().split("T")[0], remarks: "" });
      setAddFile(null);
      setShowAddForm(false);
      // Load then immediately sync the new application
      const apps = await loadData();
      const newApp = apps.find((a) => a.application_number === formData.application_number);
      if (newApp) {
        handleSyncGovPortal(newApp.application_id);
      }
    } catch {
      alert("Could not save to server. Running in offline/demo mode.");
    }
  };

  const handleRemarksSave = async (appId, userNoteText) => {
    const app = applications.find((a) => a.application_id === appId);
    if (!app) return;
    // Preserve the existing official synced note
    const { officialNote } = splitRemarks(app.remarks);
    const combined = officialNote
      ? `${userNoteText}\n[Synced Note from Gov Portal]: ${officialNote}`
      : userNoteText;
    try {
      await updateApplication(appId, {
        status: app.status,
        remarks: combined,
        submission_date: app.submission_date,
        application_number: app.application_number,
      });
      alert("Notes saved successfully!");
      loadData();
    } catch {
      alert("Saved notes locally (Demo).");
      setApplications((prev) =>
        prev.map((a) => (a.application_id === appId ? { ...a, remarks: combined } : a))
      );
    }
  };

  const handleCardFileAdd = async (appId, name, base64) => {
    try {
      await uploadApplicationFile(appId, name, base64);
      loadData();
    } catch {
      alert("File uploading requires an active backend server connection.");
    }
  };

  const handleDelete = async (appId) => {
    if (!window.confirm("Are you sure you want to delete this application tracker?")) return;
    try {
      await deleteApplication(appId);
      loadData();
    } catch {
      setApplications((prev) => prev.filter((a) => a.application_id !== appId));
    }
  };

  const checkOverdueAlert = (submissionDateStr) => {
    const diffDays = Math.ceil(Math.abs(new Date() - new Date(submissionDateStr)) / 86400000);
    return diffDays > 30;
  };

  // ── Stats ─────────────────────────────────────────────────────────────────
  const totalApplied     = applications.length;
  const approvedCount    = applications.filter((a) => a.status === "Approved" || a.status === "Benefit Received").length;
  const pendingCount     = applications.filter((a) => a.status === "Docs Submitted" || a.status === "Applied").length;
  const underReviewCount = applications.filter((a) => ["Under Review","Verified","Under review"].includes(a.status)).length;
  const rejectedCount    = applications.filter((a) => a.status === "Rejected").length;

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h2 style={{ ...styles.sectionTitle, margin: 0 }}>Application Tracker</h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: colors.textSecondary }}>
            Statuses auto-sync with the government portal database on page load
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          style={{ ...styles.btnPrimary, padding: "8px 16px", fontSize: 13 }}
        >
          {showAddForm ? "✕ Close Form" : "+ Add Application"}
        </button>
      </div>

      {error && (
        <div style={{ background: "#fef3c7", border: "1px solid #fcd34d", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 13, color: "#92400e" }}>
          ⚠️ {error}
        </div>
      )}

      {/* Expandable Add Application Form */}
      {showAddForm && (
        <div style={{ ...styles.card, border: `2px solid ${colors.saffron}`, marginBottom: 20 }}>
          <h3 style={{ margin: "0 0 16px 0", color: colors.indigo, fontSize: 16, fontWeight: 700 }}>
            Track New Scheme Application
          </h3>
          <form onSubmit={handleSaveApplication}>
            <div style={styles.formGrid}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Scheme Name *</label>
                <select
                  style={styles.select}
                  value={formData.scheme_name}
                  onChange={(e) => handleInputChange("scheme_name", e.target.value)}
                  required
                >
                  <option value="">-- Select Government Scheme --</option>
                  {schemesList.map((s) => (
                    <option key={s.scheme_id} value={s.name}>{s.name}</option>
                  ))}
                  <option value="custom">-- Custom (Not in List) --</option>
                </select>
              </div>

              {formData.scheme_name === "custom" && (
                <div style={styles.formGroup}>
                  <label style={styles.label}>Custom Scheme Name *</label>
                  <input
                    style={styles.input}
                    value={formData.custom_scheme}
                    onChange={(e) => handleInputChange("custom_scheme", e.target.value)}
                    placeholder="Enter official scheme name"
                    required
                  />
                </div>
              )}

              <div style={styles.formGroup}>
                <label style={styles.label}>Application ID / Reference Number *</label>
                <input
                  style={styles.input}
                  value={formData.application_number}
                  onChange={(e) => handleInputChange("application_number", e.target.value)}
                  placeholder="e.g. PMK2026TN001245"
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Submission Date *</label>
                <input
                  style={styles.input}
                  type="date"
                  value={formData.submission_date}
                  onChange={(e) => handleInputChange("submission_date", e.target.value)}
                  required
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Upload Acknowledgement Receipt (Optional)</label>
                <input
                  style={{ ...styles.input, padding: "8px 12px" }}
                  type="file"
                  onChange={(e) => handleFileUploadReader(e, (f) => setAddFile(f))}
                />
                {addFile && <div style={{ fontSize: 11, color: colors.green, marginTop: 4 }}>✓ Attached: {addFile.name}</div>}
              </div>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Personal Notes / Initial Remarks</label>
              <textarea
                style={{ ...styles.input, minHeight: 60, fontFamily: "inherit", resize: "vertical" }}
                value={formData.remarks}
                onChange={(e) => handleInputChange("remarks", e.target.value)}
                placeholder="e.g. Submitted at block office. Acknowledgement received."
              />
            </div>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                style={{ ...styles.btnSecondary, background: colors.white, color: colors.textSecondary, border: `1px solid ${colors.border}`, padding: "8px 16px", fontSize: 13 }}
              >
                Cancel
              </button>
              <button type="submit" style={{ ...styles.btnPrimary, padding: "8px 16px", fontSize: 13 }}>
                Save & Sync Status
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stats Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 24 }}>
        {[
          { label: "Total Applied",  val: totalApplied,     color: colors.indigo, bg: colors.indigoLight },
          { label: "Approved",       val: approvedCount,    color: "#15803D",     bg: "#DCFCE7" },
          { label: "Pending Action", val: pendingCount,     color: "#B45309",     bg: "#FEF3C7" },
          { label: "Under Review",   val: underReviewCount, color: "#1D4ED8",     bg: "#DBEAFE" },
          { label: "Rejected",       val: rejectedCount,    color: "#B91C1C",     bg: "#FEE2E2" },
        ].map((s) => (
          <div key={s.label} style={{ background: s.bg, border: "none", borderRadius: 12, padding: "14px 18px" }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: 12, color: s.color, opacity: 0.85, marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Applications List */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: colors.textMuted }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⟳</div>
          <div>Loading tracked applications...</div>
        </div>
      ) : applications.length === 0 ? (
        <div style={{ ...styles.card, textAlign: "center", padding: "48px 24px", color: colors.textMuted }}>
          <span style={{ fontSize: 36 }}>📋</span>
          <h4 style={{ margin: "12px 0 6px 0", color: colors.indigo }}>No active applications found</h4>
          <p style={{ margin: 0, fontSize: 13 }}>Click "+ Add Application" above to begin tracking your welfare scheme progress.</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {applications.map((app) => {
            const isSyncing    = syncingIds[app.application_id];
            const isRejected   = app.status === "Rejected";
            const isApproved   = app.status === "Approved" || app.status === "Benefit Received";
            const isUnderReview = ["Under Review", "Verified", "Under review"].includes(app.status);
            const isOverdue    = checkOverdueAlert(app.submission_date) && !isApproved && !isRejected;
            const dateFormatted = new Date(app.submission_date).toLocaleDateString("en-IN", {
              day: "numeric", month: "short", year: "numeric",
            });
            const { userNote, officialNote } = splitRemarks(app.remarks);

            return (
              <div
                key={app.application_id}
                style={{
                  ...styles.card,
                  position: "relative",
                  borderLeft: isApproved ? `4px solid #22C55E` :
                              isRejected  ? `4px solid #EF4444` :
                              isUnderReview ? `4px solid #60A5FA` :
                              `4px solid ${colors.saffron}`,
                  opacity: isSyncing ? 0.85 : 1,
                  transition: "opacity 0.3s",
                }}
              >
                {/* Delete button */}
                <button
                  onClick={() => handleDelete(app.application_id)}
                  style={{
                    position: "absolute", top: 16, right: 16,
                    background: "none", border: "none",
                    color: colors.textMuted, fontSize: 16, cursor: "pointer",
                  }}
                  title="Delete Application"
                  onMouseEnter={(e) => e.target.style.color = colors.danger}
                  onMouseLeave={(e) => e.target.style.color = colors.textMuted}
                >
                  🗑️
                </button>

                {/* Card Header */}
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", paddingRight: 28, marginBottom: 4 }}>
                  <div>
                    <h4 style={{ margin: "0 0 5px", fontSize: 16, color: colors.indigo, fontWeight: 700 }}>
                      {app.scheme_name}
                    </h4>
                    <div style={{ fontSize: 12, color: colors.textSecondary }}>
                      <span style={{ fontFamily: "monospace", fontWeight: 600, color: colors.textPrimary, background: "#F3F4F6", padding: "1px 6px", borderRadius: 4 }}>
                        {app.application_number}
                      </span>
                      <span style={{ margin: "0 8px", color: colors.border }}>·</span>
                      Submitted: <span style={{ fontWeight: 500 }}>{dateFormatted}</span>
                    </div>
                  </div>

                  {/* Right side: status badge + sync button */}
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
                    <StatusBadge status={app.status} />
                    <button
                      onClick={() => handleSyncGovPortal(app.application_id)}
                      disabled={isSyncing}
                      style={{
                        display: "inline-flex", alignItems: "center", gap: 5,
                        padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                        background: isSyncing ? "#F3F4F6" : colors.indigoLight,
                        color: isSyncing ? colors.textMuted : colors.indigo,
                        border: `1px solid ${colors.border}`, cursor: isSyncing ? "not-allowed" : "pointer",
                      }}
                    >
                      <span style={{ display: "inline-block", animation: isSyncing ? "spin 1s linear infinite" : "none" }}>
                        🔄
                      </span>
                      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                      {isSyncing ? "Syncing with Portal…" : "Sync Gov Portal"}
                    </button>
                  </div>
                </div>

                {/* Status Banner: Syncing overlay */}
                {isSyncing && (
                  <div style={{
                    background: "#EFF6FF", border: "1px solid #93C5FD", borderRadius: 8,
                    padding: "8px 14px", margin: "10px 0", display: "flex", alignItems: "center", gap: 10,
                  }}>
                    <span style={{ fontSize: 14, display: "inline-block", animation: "spin 1s linear infinite" }}>🔄</span>
                    <span style={{ fontSize: 13, color: "#1D4ED8", fontWeight: 600 }}>
                      Checking status with the Government Portal Database…
                    </span>
                  </div>
                )}

                {/* Status-specific banners (when not syncing) */}
                {!isSyncing && isApproved && (
                  <div style={{ background: "#F0FDF4", border: "1px solid #86EFAC", borderRadius: 8, padding: "10px 14px", margin: "12px 0", display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 20 }}>✅</span>
                    <div>
                      <div style={{ fontSize: 13, color: "#15803D", fontWeight: 700 }}>Application Approved</div>
                      <div style={{ fontSize: 12, color: "#166534" }}>
                        {app.status === "Benefit Received"
                          ? "Benefits have been disbursed for this scheme."
                          : "Your application has been approved by government authorities. Benefits will be processed shortly."}
                      </div>
                    </div>
                  </div>
                )}

                {!isSyncing && isRejected && (
                  <div style={{ background: "#FFF5F5", border: "1px solid #FCA5A5", borderRadius: 8, padding: "10px 14px", margin: "12px 0", display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 20 }}>❌</span>
                    <div>
                      <div style={{ fontSize: 13, color: "#B91C1C", fontWeight: 700 }}>Application Rejected</div>
                      <div style={{ fontSize: 12, color: "#991B1B" }}>
                        Your application has been discontinued by the government portal. Review the official remarks below for details.
                      </div>
                    </div>
                  </div>
                )}

                {!isSyncing && isUnderReview && (
                  <div style={{ background: "#EFF6FF", border: "1px solid #93C5FD", borderRadius: 8, padding: "10px 14px", margin: "12px 0", display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 20 }}>⏳</span>
                    <div>
                      <div style={{ fontSize: 13, color: "#1D4ED8", fontWeight: 700 }}>Under Government Review</div>
                      <div style={{ fontSize: 12, color: "#1E40AF" }}>
                        Your application is currently being evaluated by government authorities. No action needed.
                      </div>
                    </div>
                  </div>
                )}

                {/* Timeline — only shown for non-rejected statuses */}
                {!isRejected && !isSyncing && (
                  <StatusTimeline status={app.status} />
                )}

                {/* 30-day overdue alert */}
                {isOverdue && !isSyncing && (
                  <div style={{ background: "#FFF9E6", border: "1px solid #FFD5B0", borderRadius: 8, padding: "8px 14px", margin: "8px 0" }}>
                    <div style={{ fontSize: 12, color: "#B45309", fontWeight: 600 }}>
                      ⚠️ No status updates in 30+ days. Try syncing with the government portal or verify the application status manually.
                    </div>
                  </div>
                )}

                {/* Official Remarks Panel */}
                {!isSyncing && officialNote && (
                  <OfficialRemarkPanel status={app.status} officialNote={officialNote} />
                )}

                {/* Notes & Attachments Grid */}
                <div style={{
                  display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20,
                  borderTop: `1px solid ${colors.border}`, paddingTop: 16, marginTop: 14,
                }}>
                  {/* User Notes */}
                  <div>
                    <label style={{ ...styles.label, marginBottom: 4 }}>Personal Notes & Records</label>
                    <textarea
                      id={`notes-${app.application_id}`}
                      defaultValue={userNote}
                      placeholder="Add personal notes (e.g. 'VAO verified land records on 14 June')"
                      style={{
                        width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${colors.border}`,
                        fontSize: 12, color: colors.textPrimary, background: colors.surface, minHeight: 60,
                        resize: "vertical", fontFamily: "inherit", outline: "none", boxSizing: "border-box",
                      }}
                    />
                    <button
                      onClick={() => {
                        const txt = document.getElementById(`notes-${app.application_id}`).value;
                        handleRemarksSave(app.application_id, txt);
                      }}
                      style={{
                        ...styles.btnSecondary, background: colors.indigoLight, color: colors.indigo,
                        border: "none", padding: "6px 12px", fontSize: 11, fontWeight: 600,
                        borderRadius: 6, cursor: "pointer", marginTop: 8,
                      }}
                    >
                      Save Notes
                    </button>
                  </div>

                  {/* Documents */}
                  <div style={{ borderLeft: `1px solid ${colors.border}`, paddingLeft: 20 }}>
                    <label style={{ ...styles.label, marginBottom: 4 }}>Uploaded Proofs & Receipts</label>
                    <div style={{ minHeight: 40, marginBottom: 10 }}>
                      {app.files && app.files.length > 0 ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {app.files.map((file) => (
                            <a
                              key={file.file_id}
                              href={`${backendHost}/${file.file_path}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: colors.indigo, textDecoration: "none", fontWeight: 500 }}
                            >
                              📄 {file.file_name} <span style={{ fontSize: 9, color: colors.textMuted }}>(Open)</span>
                            </a>
                          ))}
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: colors.textMuted, fontStyle: "italic" }}>No files uploaded yet.</span>
                      )}
                    </div>
                    <div>
                      <input
                        style={{ display: "none" }}
                        id={`upload-file-${app.application_id}`}
                        type="file"
                        onChange={(e) => handleFileUploadReader(e, (f) => handleCardFileAdd(app.application_id, f.name, f.data))}
                      />
                      <label
                        htmlFor={`upload-file-${app.application_id}`}
                        style={{
                          background: colors.white, color: colors.textSecondary,
                          border: `1px solid ${colors.border}`, padding: "6px 12px",
                          fontSize: 11, fontWeight: 600, borderRadius: 6, cursor: "pointer", display: "inline-block",
                        }}
                      >
                        📎 Upload Document Proof
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
