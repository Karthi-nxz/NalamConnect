import { useState, useEffect, useCallback } from "react";
import { styles } from "./constants";
import HomePage from "./pages/HomePage";
import ProfilePage from "./pages/ProfilePage";
import ChatPage from "./pages/ChatPage";
import SchemesPage from "./pages/SchemesPage";
import CentersPage from "./pages/CentersPage";
import CalendarPage from "./pages/CalendarPage";
import TamilNaduMapPage from "./pages/TamilNaduMapPage";
import AdminPage from "./pages/AdminPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import FormFillerPage from "./pages/FormFillerPage";
import { getProfile } from "./api/profile-api";
import { getAuthSession, clearAuthSession, fetchCurrentUser, logoutSession, saveAuthSession } from "./api/auth-api";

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
      type="button"
      onClick={onClick}
      aria-label={count > 0 ? `Notifications: ${count} unread` : "Notifications and portal sync"}
      style={{
        background: "none", border: "none", cursor: "pointer",
        position: "relative", padding: "4px 8px", fontSize: 18,
        color: "rgba(255,255,255,0.75)",
      }}
      title="Notifications"
    >
      <span aria-hidden="true">🔔</span>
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
function Navbar({ page, setPage, notifCount, authUser, onLogout, accessibilityMode, onToggleAccessibility }) {
  const tabs = [
    { id: "home",        label: "Home" },
    { id: "profile",     label: "My Profile" },
    { id: "schemes",     label: "Scheme Recommendations" },
    { id: "form-filler", label: "AI Auto Form Filler" },
    { id: "centers",     label: "Service Centers" },
    { id: "map",         label: "TN Map" },
    { id: "calendar",    label: "Calendar" },
    { id: "chat",        label: "AI Assistant" },
  ];
  return (
    <header>
      <nav style={styles.nav} aria-label="Main navigation">
        <div style={styles.navBrand}>
          <TNEmblem />
          <span>NalamConnect</span>
        </div>
        {!accessibilityMode && (
          <div style={styles.navTabs}>
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={page === t.id ? "page" : undefined}
                style={styles.navTab(page === t.id)}
                onClick={() => setPage(t.id)}
              >
                {t.label}
              </button>
            ))}
            {/* Admin tab */}
            <button
              type="button"
              aria-label="Admin and portal sync settings"
              aria-current={page === "admin" ? "page" : undefined}
              style={{ ...styles.navTab(page === "admin"), opacity: 0.8 }}
              onClick={() => setPage("admin")}
              title="Admin & Portal Sync"
            >
              <span aria-hidden="true">🔧</span>
            </button>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            onClick={onToggleAccessibility}
            aria-pressed={accessibilityMode}
            aria-label={accessibilityMode ? "Turn off Accessibility Mode" : "Turn on Accessibility Mode for large fonts, simple navigation, and easy explanations"}
            style={{
              background: accessibilityMode ? "#FF6B00" : "rgba(255,255,255,0.16)",
              border: `1px solid ${accessibilityMode ? "#FFB347" : "rgba(255,255,255,0.32)"}`,
              color: "#fff",
              padding: "5px 12px",
              borderRadius: 20,
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: "nowrap",
            }}
          >
            <span aria-hidden="true">♿</span> {accessibilityMode ? "Easy Read: ON" : "Easy Read"}
          </button>
          {!accessibilityMode && <NotifBell count={notifCount} onClick={() => setPage("admin")} />}
          {authUser && (
            <>
              <span style={{ fontSize: 12, color: "rgba(255,255,255,0.85)", fontWeight: 500 }}>
                {authUser.name && authUser.name !== "User" ? authUser.name : authUser.phone}
              </span>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out of NalamConnect"
                style={{
                  background: "rgba(255,255,255,0.14)",
                  border: "1px solid rgba(255,255,255,0.28)",
                  color: "#fff",
                  padding: "5px 12px",
                  borderRadius: 6,
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Logout
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Simple Step-by-Step Navigation Bar shown when Accessibility Mode is ON */}
      {accessibilityMode && (
        <nav
          aria-label="Simple navigation"
          style={{
            background: "#FFF4E8",
            borderBottom: "2px solid #FF6B00",
            padding: "12px 20px",
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            justifyContent: "center",
          }}
        >
          {[
            { id: "home", label: "1. Home" },
            { id: "profile", label: "2. My Details" },
            { id: "schemes", label: "3. Schemes & Eligibility" },
            { id: "form-filler", label: "4. Form Filler" },
            { id: "centers", label: "5. Nearby Offices" },
            { id: "map", label: "6. District Map" },
            { id: "calendar", label: "7. Calendar" },
            { id: "chat", label: "8. Ask Assistant" },
          ].map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setPage(item.id)}
                style={{
                  background: active ? "#1A3C7A" : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#1A3C7A",
                  border: `2px solid ${active ? "#1A3C7A" : "#7B96C8"}`,
                  borderRadius: 10,
                  padding: "10px 16px",
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}

// ─── App root ─────────────────────────────────────────────────────────────────
export default function App() {
  const initialSession = getAuthSession();
  const [authUser, setAuthUser] = useState(initialSession?.user || null);
  const [page, setPage] = useState(initialSession?.token ? "home" : "login");
  const [profile, setProfile] = useState({ language: "English" });
  const [profileExists, setProfileExists] = useState(false);
  const [profileCompletion, setProfileCompletion] = useState(null);
  const [profileLoading, setProfileLoading] = useState(Boolean(initialSession?.token));
  const [notifCount, setNotifCount] = useState(0);
  const [accessibilityMode, setAccessibilityMode] = useState(() => {
    try {
      return localStorage.getItem("nalamconnect_a11y_mode") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.a11y = accessibilityMode ? "true" : "false";
    try {
      localStorage.setItem("nalamconnect_a11y_mode", accessibilityMode ? "true" : "false");
    } catch {
      // ignore storage errors
    }
  }, [accessibilityMode]);

  const toggleAccessibilityMode = () => setAccessibilityMode((v) => !v);

  const loadAuthenticatedProfile = useCallback(async ({ redirectOnIncomplete = false } = {}) => {
    setProfileLoading(true);
    try {
      const data = await getProfile();
      if (data?.success) {
        setProfileExists(Boolean(data.exists));
        setProfileCompletion(data.profileCompletion || null);
        if (data.profile) {
          setProfile({ language: "English", ...data.profile });
        } else {
          setProfile({ language: "English" });
        }
        if (redirectOnIncomplete) {
          setPage(data.profileCompleted ? "home" : "profile");
        }
      }
    } catch (err) {
      console.error("Failed to load user profile:", err);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const session = getAuthSession();
    if (!session?.token) {
      setProfileLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { ok, data } = await fetchCurrentUser(session.token);
        if (cancelled) return;
        if (ok && data?.success && data.user) {
          setAuthUser(data.user);
          saveAuthSession({ token: session.token, user: data.user });
          setProfileCompletion(data.profileCompletion || null);
          await loadAuthenticatedProfile({ redirectOnIncomplete: !data.profileCompleted });
        } else {
          clearAuthSession();
          setAuthUser(null);
          setProfile({ language: "English" });
          setProfileExists(false);
          setProfileCompletion(null);
          setProfileLoading(false);
          setPage("login");
        }
      } catch {
        if (!cancelled) setProfileLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [loadAuthenticatedProfile]);

  const handleAuthSuccess = async (data) => {
    setAuthUser(data.user);

    if (data.profile) {
      setProfile({ language: "English", ...data.profile });
      setProfileExists(true);
      setProfileCompletion(data.profileCompletion || null);
      setProfileLoading(false);
      setPage(data.profileCompleted ? "home" : "profile");
      return;
    }

    setProfile({ language: "English" });
    setProfileExists(false);
    setProfileCompletion(data.profileCompletion || null);
    await loadAuthenticatedProfile({ redirectOnIncomplete: true });
  };

  const handleProfileSaved = (savedData) => {
    if (savedData?.profile) {
      setProfile({ language: "English", ...savedData.profile });
      setProfileExists(true);
      if (savedData.profile.name && authUser) {
        const updatedUser = { ...authUser, name: savedData.profile.name };
        setAuthUser(updatedUser);
        const session = getAuthSession();
        if (session?.token) {
          saveAuthSession({ token: session.token, user: updatedUser });
        }
      }
    }
    if (savedData?.profileCompletion) {
      setProfileCompletion(savedData.profileCompletion);
    }
  };

  const handleLogout = async () => {
    await logoutSession();
    setAuthUser(null);
    setProfile({ language: "English" });
    setProfileExists(false);
    setProfileCompletion(null);
    setPage("login");
  };

  const renderPage = () => {
    if (!authUser && page !== "login" && page !== "signup") {
      return <LoginPage setPage={setPage} onAuthSuccess={handleAuthSuccess} />;
    }

    switch (page) {
      case "home":
        return (
          <HomePage
            setPage={setPage}
            authUser={authUser}
            profile={profile}
            profileExists={profileExists}
            profileCompletion={profileCompletion}
            profileLoading={profileLoading}
            accessibilityMode={accessibilityMode}
            onToggleAccessibility={toggleAccessibilityMode}
          />
        );
      case "profile":
        return (
          <ProfilePage
            profile={profile}
            setProfile={setProfile}
            setPage={setPage}
            authUser={authUser}
            profileExists={profileExists}
            profileCompletion={profileCompletion}
            profileLoading={profileLoading}
            onProfileSaved={handleProfileSaved}
          />
        );
      case "chat":        return <ChatPage profile={profile} />;
      case "schemes":     return <SchemesPage setPage={setPage} profile={profile} accessibilityMode={accessibilityMode} />;
      case "centers":     return <CentersPage profile={profile} />;
      case "map":         return <TamilNaduMapPage profile={profile} setPage={setPage} accessibilityMode={accessibilityMode} />;
      case "calendar":    return <CalendarPage setPage={setPage} accessibilityMode={accessibilityMode} />;
      case "admin":       return <AdminPage onNotifCountChange={setNotifCount} />;
      case "login":       return <LoginPage setPage={setPage} onAuthSuccess={handleAuthSuccess} />;
      case "signup":      return <SignupPage setPage={setPage} onAuthSuccess={handleAuthSuccess} />;
      case "form-filler":
        return (
          <FormFillerPage
            profile={profile}
            setProfile={setProfile}
            setPage={setPage}
            authUser={authUser}
            profileExists={profileExists}
            profileCompletion={profileCompletion}
            onProfileSaved={handleProfileSaved}
          />
        );
      default:
        return (
          <HomePage
            setPage={setPage}
            authUser={authUser}
            profile={profile}
            profileExists={profileExists}
            profileCompletion={profileCompletion}
            profileLoading={profileLoading}
            accessibilityMode={accessibilityMode}
            onToggleAccessibility={toggleAccessibilityMode}
          />
        );
    }
  };

  return (
    <div style={styles.app}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="sr-only" aria-live="polite">
        {accessibilityMode
          ? "Accessibility Mode is enabled: large fonts, simple navigation, and easy-to-understand explanations."
          : ""}
      </div>
      {authUser && page !== "login" && page !== "signup" && (
        <Navbar
          page={page}
          setPage={setPage}
          notifCount={notifCount}
          authUser={authUser}
          onLogout={handleLogout}
          accessibilityMode={accessibilityMode}
          onToggleAccessibility={toggleAccessibilityMode}
        />
      )}
      <main id="main-content" tabIndex={-1}>
        {renderPage()}
      </main>
    </div>
  );
}
