/**
 * Sync bridge running on the NalamConnect web app (localhost:3000 / 5173).
 * Signals extension presence to the page and relays saved profile + auth token
 * into chrome.storage.local automatically whenever the user saves or uploads data.
 */
(function initSyncBridge() {
  document.documentElement.dataset.nalamconnectExt = "1";
  window.dispatchEvent(new CustomEvent("nalamconnect:extension-ready"));

  function readTokenFromLocalStorage() {
    try {
      const raw = localStorage.getItem("nalamconnect_auth_session");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.token || null;
    } catch {
      return null;
    }
  }

  function syncTokenAndProfile(token, profile) {
    const resolvedToken = token || readTokenFromLocalStorage();
    if (!resolvedToken && !profile) return;
    chrome.runtime.sendMessage({
      type: "SYNC_FROM_WEBAPP",
      token: resolvedToken,
      profile: profile || null,
    });
  }

  // Initial sync on page load
  syncTokenAndProfile(null, null);

  // Listen for live sync events from FormFillerPage / ProfilePage / App
  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const msg = event.data;
    if (!msg || msg.source !== "nalamconnect-webapp") return;

    if (msg.type === "SYNC_PROFILE") {
      syncTokenAndProfile(msg.token, msg.profile);
    }
  });
})();
