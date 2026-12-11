const DISPLAY_FIELDS = [
  ["name", "Full Name"],
  ["dob", "DOB"],
  ["gender", "Gender"],
  ["mobile", "Mobile"],
  ["email", "Email"],
  ["pan_number", "PAN"],
  ["district", "District"],
  ["taluk", "Taluk"],
  ["pincode", "Pincode"],
  ["address", "Address"],
  ["annual_income", "Annual Income"],
  ["occupation", "Occupation"],
  ["education", "Education"],
  ["community", "Community"],
  ["ration_card_type", "Ration Card"],
];

function setStatus(msg, isError = false) {
  const el = document.getElementById("statusMsg");
  el.textContent = msg;
  el.style.color = isError ? "#C0392B" : "#1B7A4A";
}

function renderProfile(profile, updatedAt) {
  const syncEl = document.getElementById("syncTime");
  const container = document.getElementById("fieldsContainer");
  container.innerHTML = "";

  if (!profile) {
    syncEl.textContent = "Not synced yet";
    container.innerHTML =
      '<div style="font-size:12px;color:#5a5a5a;padding:8px 0;">Open NalamConnect → AI Auto Form Filler and save or upload your data to sync automatically.</div>';
    return;
  }

  syncEl.textContent = updatedAt
    ? `Synced ${new Date(updatedAt).toLocaleTimeString()}`
    : "Profile ready";

  for (const [key, label] of DISPLAY_FIELDS) {
    const val = profile[key] || (key === "community" ? profile.category : "");
    if (!val) continue;

    const row = document.createElement("div");
    row.className = "row";

    const left = document.createElement("div");
    left.innerHTML = `<span class="field-label">${label}:</span> <span class="field-val" title="${String(val)}">${String(val)}</span>`;

    const copyBtn = document.createElement("button");
    copyBtn.className = "copy-btn";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(String(val));
      copyBtn.textContent = "✓";
      setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 1200);
    });

    row.appendChild(left);
    row.appendChild(copyBtn);
    container.appendChild(row);
  }
}

async function loadStored() {
  const { profile, updatedAt, autoFillOnLoad } = await chrome.storage.local.get([
    "profile",
    "updatedAt",
    "autoFillOnLoad",
  ]);
  const toggle = document.getElementById("autoFillToggle");
  if (toggle) toggle.checked = autoFillOnLoad !== false;
  renderProfile(profile, updatedAt);
  return profile;
}

document.getElementById("autoFillToggle").addEventListener("change", async (e) => {
  await chrome.storage.local.set({ autoFillOnLoad: e.target.checked });
  setStatus(e.target.checked ? "✓ Auto-fill on form open enabled." : "Auto-fill on form open paused.");
});

async function runInTab(tabId, profile, allFrames) {
  await chrome.scripting.executeScript({
    target: { tabId, allFrames },
    files: ["autofill-engine.js"],
  });

  const frameResults = await chrome.scripting.executeScript({
    target: { tabId, allFrames },
    func: (prof) => window.NalamConnectAutoFill.fillDocument(prof),
    args: [profile],
  });

  const totalFilled = frameResults.reduce((acc, item) => acc + (item?.result?.filledCount || 0), 0);
  const totalInspected = frameResults.reduce((acc, item) => acc + (item?.result?.inspectedCount || 0), 0);
  const allFields = Array.from(new Set(frameResults.flatMap((item) => item?.result?.fields || [])));
  return { totalFilled, totalInspected, allFields };
}

document.getElementById("fillBtn").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  const url = tab.url || "";
  if (/^(chrome|edge|about|devtools|chrome-extension):/i.test(url) || url.includes("chromewebstore.google.com")) {
    setStatus("Switch to your Google Form or registration form tab (this is a browser system page).", true);
    return;
  }

  let { profile, token } = await chrome.storage.local.get(["profile", "token"]);
  if (!profile && token) {
    const resp = await chrome.runtime.sendMessage({ type: "REFRESH_PROFILE" }).catch(() => null);
    profile = resp?.profile || null;
  }

  if (!profile) {
    setStatus("No profile synced yet. Save info in NalamConnect first.", true);
    return;
  }

  try {
    if (!chrome.scripting || !chrome.scripting.executeScript) {
      throw new Error("Extension needs reload in chrome://extensions (missing scripting permission).");
    }

    let summary;
    try {
      summary = await runInTab(tab.id, profile, true);
    } catch {
      // Fallback to top frame only if a sandboxed/restricted iframe blocked allFrames injection
      summary = await runInTab(tab.id, profile, false);
    }

    if (summary.totalFilled > 0) {
      setStatus(`✓ Filled ${summary.totalFilled} field(s): ${summary.allFields.join(", ")}`);
    } else if (summary.totalInspected === 0) {
      setStatus("No fillable form inputs found on this page.", true);
    } else {
      setStatus(`Scanned ${summary.totalInspected} input(s) — none matched your saved profile fields.`, true);
    }
  } catch (err) {
    try {
      const result = await chrome.tabs.sendMessage(tab.id, { type: "TRIGGER_FILL" });
      if (result?.filledCount > 0) {
        setStatus(`✓ Filled ${result.filledCount} field(s): ${(result.fields || []).join(", ")}`);
        return;
      }
    } catch {
      // ignore fallback error
    }

    if (url.startsWith("file://")) {
      setStatus("Enable 'Allow access to file URLs' in chrome://extensions → Details for local HTML forms.", true);
    } else {
      setStatus(`Auto-Fill error: ${err?.message || "Reload extension in chrome://extensions and refresh the form tab."}`, true);
    }
  }
});

document.getElementById("refreshBtn").addEventListener("click", async () => {
  setStatus("Syncing from NalamConnect…");
  const resp = await chrome.runtime.sendMessage({ type: "REFRESH_PROFILE" }).catch(() => null);
  if (resp?.ok) {
    await loadStored();
    setStatus("✓ Profile synced from NalamConnect.");
  } else {
    setStatus(resp?.error || "Could not sync. Is NalamConnect running?", true);
  }
});

document.getElementById("openAppBtn").addEventListener("click", () => {
  chrome.tabs.create({ url: "http://localhost:3000/" });
});

loadStored();
