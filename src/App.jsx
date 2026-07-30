import { useState, useEffect } from "react";
import { styles } from "./constants";
import HomePage from "./pages/HomePage";
import ProfilePage from "./pages/ProfilePage";
import ChatPage from "./pages/ChatPage";
import SchemesPage from "./pages/SchemesPage";
import TrackerPage from "./pages/TrackerPage";
import AdminPage from "./pages/AdminPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import FormFillerPage from "./pages/FormFillerPage";
import { getProfile } from "./api/profile-api";

// ─── Tamil Nadu Emblem Icon ────────────────────────────────────────────────────
function TNEmblem() {
  return (
    <div style={{ width: 28, height: 28, borderRadius: 6, background: "linear-gradient(135deg, #FF6B00, #FFB347)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, boxShadow: "0 2px 6px rgba(255,107,0,0.4)" }}>
      🏛
    </div>
  );
}

// ─── Notification Bell ────────────────────────────────────────────────────────
function NotifBell({ count, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "none", border: "none", cursor: "pointer",
        position: "relative", padding: "4px 8px", fontSize: 18,
        color: "rgba(255,255,255,0.75)",
      }}
      title="Notifications"
    >
      🔔
      {count > 0 && (
        <span style={{
          position: "absolute", top: 0, right: 2,
          background: "#FF6B00", color: "#fff",
          borderRadius: "50%", width: 16, height: 16,
          fontSize: 9, fontWeight: 800,
          display: "flex", alignItems: "center", justifyContent: "center",
          border: "2px solid #1A3C7A",
        }}>
          {count > 9 ? "9+" : count}
        </span>
      )}
    </button>
  );
}

// ─── Navbar ───────────────────────────────────────────────────────────────────
function Navbar({ page, setPage, notifCount }) {
  const tabs = [
    { id: "home",    label: "Home" },
    { id: "profile", label: "My Profile" },
    { id: "schemes", label: "Scheme Recommendations" },
    { id: "chat",    label: "AI Assistant" },
    { id: "tracker", label: "Application Tracker" },
  ];
  return (
    <nav style={styles.nav}>
      <div style={styles.navBrand}>
        <TNEmblem />
        <span>NalamConnect</span>
      </div>
      <div style={styles.navTabs}>
        {tabs.map((t) => (
          <button key={t.id} style={styles.navTab(page === t.id)} onClick={() => setPage(t.id)}>
            {t.label}
          </button>
        ))}
        {/* Admin tab */}
        <button style={{ ...styles.navTab(page === "admin"), opacity: 0.8 }} onClick={() => setPage("admin")}>
          🔧
        </button>
      </div>
      <NotifBell count={notifCount} onClick={() => setPage("admin")} />
    </nav>
  );
}

// ─── App root ─────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("login");
  const [profile, setProfile] = useState({ language: "English" });
  const [notifCount, setNotifCount] = useState(0);
  const [selectedScheme, setSelectedScheme] = useState(null);

  useEffect(() => {
    if (page !== "login" && page !== "signup") {
      (async () => {
        try {
          const data = await getProfile("default_user");
          if (data && data.profile) {
            setProfile(data.profile);
          }
        } catch (err) {
          console.error("Failed to load user profile on startup:", err);
        }
      })();
    }
  }, [page]);

  const renderPage = () => {
    switch (page) {
      case "home":    return <HomePage setPage={setPage} />;
      case "profile": return <ProfilePage profile={profile} setProfile={setProfile} setPage={setPage} />;
      case "chat":    return <ChatPage profile={profile} />;
      case "schemes": return <SchemesPage setPage={setPage} setSelectedScheme={setSelectedScheme} profile={profile} />;
      case "tracker": return <TrackerPage />;
      case "admin":   return <AdminPage onNotifCountChange={setNotifCount} />;
      case "login":   return <LoginPage setPage={setPage} />;
      case "signup":  return <SignupPage setPage={setPage} />;
      case "form-filler": return <FormFillerPage profile={profile} setProfile={setProfile} setPage={setPage} selectedScheme={selectedScheme} />;
      default:        return <HomePage setPage={setPage} />;
    }
  };

  return (
    <div style={styles.app}>
      {page !== "login" && page !== "signup" && (
        <Navbar page={page} setPage={setPage} notifCount={notifCount} />
      )}
      {renderPage()}
    </div>
  );
}
