/**
 * Background Service Worker for NalamConnect AI Auto-Fill.
 * Keeps the user's NalamConnect profile synced in chrome.storage.local.
 */
const API_URL = "http://localhost:3001/api";

async function fetchLatestProfileFromBackend(token) {
  if (!token) return null;
  const res = await fetch(`${API_URL}/profile`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.profile || null;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === "SYNC_FROM_WEBAPP") {
    (async () => {
      try {
        const stored = await chrome.storage.local.get(["token", "profile"]);
        const token = message.token || stored.token || null;
        let profile = message.profile || stored.profile || null;

        if (token && !message.profile) {
          const fresh = await fetchLatestProfileFromBackend(token).catch(() => null);
          if (fresh) profile = fresh;
        }

        await chrome.storage.local.set({
          token,
          profile,
          updatedAt: new Date().toISOString(),
        });

        sendResponse({ ok: true, hasProfile: Boolean(profile) });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  if (message.type === "REFRESH_PROFILE") {
    (async () => {
      try {
        const stored = await chrome.storage.local.get(["token", "profile"]);
        if (!stored.token) {
          sendResponse({ ok: false, error: "Open NalamConnect (http://localhost:3000) and log in first." });
          return;
        }
        const fresh = await fetchLatestProfileFromBackend(stored.token);
        if (fresh) {
          await chrome.storage.local.set({
            profile: fresh,
            updatedAt: new Date().toISOString(),
          });
        }
        sendResponse({ ok: true, profile: fresh || stored.profile || null });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }
});
