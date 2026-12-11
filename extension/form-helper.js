/**
 * Floating Auto-Fill helper + automatic form-open fill injected on external registration forms.
 */
(function initFormHelper() {
  if (window.__nalamConnectFormHelperLoaded) return;
  window.__nalamConnectFormHelperLoaded = true;

  const WIDGET_ID = "nalamconnect-autofill-widget";
  let autoFillAttempted = false;

  function showToast(text, isError = false) {
    if (window !== window.top) return;
    const existing = document.getElementById("nalamconnect-autofill-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "nalamconnect-autofill-toast";
    toast.textContent = text;
    Object.assign(toast.style, {
      position: "fixed",
      bottom: "76px",
      right: "20px",
      zIndex: "2147483647",
      background: isError ? "#C0392B" : "#1B7A4A",
      color: "#fff",
      padding: "10px 14px",
      borderRadius: "8px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "13px",
      fontWeight: "600",
      boxShadow: "0 6px 20px rgba(0,0,0,0.22)",
    });
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  async function getSyncedProfile() {
    const stored = await chrome.storage.local.get(["profile", "token"]);
    if (stored.profile) return stored.profile;
    if (stored.token) {
      const resp = await chrome.runtime.sendMessage({ type: "REFRESH_PROFILE" }).catch(() => null);
      return resp?.profile || null;
    }
    return null;
  }

  async function runAutoFill({ showFeedback = true, silentIfZero = false } = {}) {
    const profile = await getSyncedProfile();

    if (!profile) {
      if (showFeedback && !silentIfZero && window === window.top) {
        showToast("No profile synced yet. Save info in NalamConnect first.", true);
      }
      return { filledCount: 0, fields: [] };
    }

    const result = await window.NalamConnectAutoFill.fillDocument(profile);

    if (window !== window.top && result.filledCount > 0) {
      window.top.postMessage(
        { type: "NALAMCONNECT_FRAME_FILLED", filledCount: result.filledCount, fields: result.fields },
        "*"
      );
    }

    if (showFeedback && window === window.top) {
      if (result.filledCount > 0) {
        showToast(`✓ Auto-filled ${result.filledCount} field${result.filledCount === 1 ? "" : "s"} (${result.fields.join(", ")})`);
      } else if (!silentIfZero) {
        showToast("No matching fields found on this page. Use the extension popup to copy fields.", true);
      }
    }
    return result;
  }

  window.__nalamConnectRunFill = () => runAutoFill({ showFeedback: false });

  function countVisibleInputs() {
    const engine = window.NalamConnectAutoFill;
    if (!engine) return 0;
    const els = document.querySelectorAll(
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea, [role="radiogroup"], [role="listbox"]'
    );
    let count = 0;
    for (const el of els) {
      if (engine.isElementVisible(el)) count++;
      if (count >= 2) return count;
    }
    return count;
  }

  async function maybeMountAndAutoFill() {
    if (!document.body) return;
    if (countVisibleInputs() < 1) return;

    const stored = await chrome.storage.local.get(["profile", "token", "autoFillOnLoad"]);
    if (!stored.profile && !stored.token) return;

    if (!autoFillAttempted && stored.autoFillOnLoad !== false) {
      autoFillAttempted = true;
      await runAutoFill({ showFeedback: true, silentIfZero: true });
    }

    if (window !== window.top) return;
    if (document.getElementById(WIDGET_ID)) return;
    if (countVisibleInputs() < 2) return;

    const container = document.createElement("div");
    container.id = WIDGET_ID;
    Object.assign(container.style, {
      position: "fixed",
      bottom: "20px",
      right: "20px",
      zIndex: "2147483647",
      display: "flex",
      alignItems: "center",
      gap: "8px",
      background: "#1A3C7A",
      color: "#fff",
      padding: "8px 12px",
      borderRadius: "999px",
      boxShadow: "0 8px 24px rgba(26, 60, 122, 0.35)",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "13px",
      border: "2px solid #FF6B00",
    });

    const fillBtn = document.createElement("button");
    fillBtn.type = "button";
    fillBtn.textContent = "⚡ Auto-Fill with NalamConnect";
    Object.assign(fillBtn.style, {
      background: "#FF6B00",
      color: "#fff",
      border: "none",
      borderRadius: "999px",
      padding: "6px 12px",
      fontWeight: "700",
      fontSize: "12px",
      cursor: "pointer",
    });
    fillBtn.addEventListener("click", () => runAutoFill({ showFeedback: true, silentIfZero: false }));

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "×";
    closeBtn.title = "Hide helper";
    Object.assign(closeBtn.style, {
      background: "transparent",
      color: "rgba(255,255,255,0.8)",
      border: "none",
      fontSize: "16px",
      cursor: "pointer",
      padding: "0 4px",
      lineHeight: "1",
    });
    closeBtn.addEventListener("click", () => container.remove());

    container.appendChild(fillBtn);
    container.appendChild(closeBtn);
    document.body.appendChild(container);
  }

  if (window === window.top) {
    window.addEventListener("message", (event) => {
      if (event.data?.type === "NALAMCONNECT_FRAME_FILLED" && event.data.filledCount > 0) {
        showToast(`✓ Auto-filled ${event.data.filledCount} field${event.data.filledCount === 1 ? "" : "s"} in embedded form`);
      }
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "TRIGGER_FILL") {
      runAutoFill({ showFeedback: true, silentIfZero: false }).then((result) => sendResponse(result));
      return true;
    }
  });

  setTimeout(maybeMountAndAutoFill, 700);
  setTimeout(() => {
    autoFillAttempted = false;
    maybeMountAndAutoFill();
  }, 2200);

  let checkTimer = null;
  const observer = new MutationObserver(() => {
    if (checkTimer) return;
    checkTimer = setTimeout(() => {
      checkTimer = null;
      maybeMountAndAutoFill();
    }, 700);
  });
  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
