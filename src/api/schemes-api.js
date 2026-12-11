/**
 * Nalam Connect Frontend API Client
 * Communicates with the backend Express server.
 * Falls back to mock data when server is unavailable.
 */

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

// ─── Generic fetch helper ─────────────────────────────────────────────────────

async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: "Network error" }));
    throw new Error(err.error || `HTTP ${response.status}`);
  }
  return response.json();
}

// ─── Schemes ──────────────────────────────────────────────────────────────────

export async function fetchSchemes({ sector, search, source, limit = 100, offset = 0 } = {}) {
  const params = new URLSearchParams();
  if (sector && sector !== "All") params.set("sector", sector);
  if (search) params.set("search", search);
  if (source && source !== "All") params.set("source", source);
  params.set("limit", limit);
  params.set("offset", offset);

  const data = await apiFetch(`/schemes?${params}`);
  return data.data || [];
}

export async function fetchSchemeById(id) {
  const data = await apiFetch(`/schemes/${id}`);
  return data.data;
}

export async function matchSchemes(profile, { sector, search, source, limit = 100 } = {}) {
  const data = await apiFetch("/schemes/match", {
    method: "POST",
    body: JSON.stringify({ profile, sector, search, source, limit }),
  });
  return data.data || [];
}

export async function fetchPortalSources() {
  const data = await apiFetch("/schemes/sources");
  return data.data || [];
}

export async function fetchSchemeStats() {
  const data = await apiFetch("/schemes/stats");
  return data.data;
}

export async function fetchSectors() {
  const data = await apiFetch("/schemes/sectors");
  return data.data || ["All"];
}

export async function fetchSearchSuggestions(query = "") {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  const data = await apiFetch(`/schemes/suggest?${params.toString()}`);
  return {
    categories: data.categories || [],
    schemes: data.schemes || [],
  };
}

// ─── Sync ─────────────────────────────────────────────────────────────────────

export async function fetchSyncStatus() {
  const data = await apiFetch("/sync/status");
  return data.data;
}

export async function triggerSync() {
  const data = await apiFetch("/sync/trigger", { method: "POST" });
  return data;
}

export async function fetchSyncLogs(limit = 20) {
  const data = await apiFetch(`/sync/logs?limit=${limit}`);
  return data.data || [];
}

export async function fetchDataSources() {
  const data = await apiFetch("/sync/sources");
  return data.data || [];
}

// ─── Notifications ────────────────────────────────────────────────────────────

export async function fetchNotifications(unreadOnly = false) {
  const data = await apiFetch(`/notifications${unreadOnly ? "?unread=true" : ""}`);
  return { notifications: data.data || [], unreadCount: data.unreadCount || 0 };
}

export async function markNotificationRead(id) {
  return apiFetch(`/notifications/${id}/read`, { method: "PUT" });
}

export async function markAllNotificationsRead() {
  return apiFetch("/notifications/read-all", { method: "PUT" });
}

// ─── Health check ─────────────────────────────────────────────────────────────

export async function checkServerHealth() {
  try {
    const data = await apiFetch("/health");
    return { online: true, ...data };
  } catch {
    return { online: false };
  }
}

// ─── Applications ────────────────────────────────────────────────────────────

export async function fetchApplications() {
  const data = await apiFetch("/applications");
  return data.data || [];
}

export async function createApplication(applicationData) {
  return apiFetch("/applications", {
    method: "POST",
    body: JSON.stringify(applicationData),
  });
}

export async function updateApplication(id, applicationData) {
  return apiFetch(`/applications/${id}`, {
    method: "PUT",
    body: JSON.stringify(applicationData),
  });
}

export async function uploadApplicationFile(id, fileName, base64Data) {
  return apiFetch(`/applications/${id}/upload`, {
    method: "POST",
    body: JSON.stringify({ fileName, fileData: base64Data }),
  });
}

export async function deleteApplication(id) {
  return apiFetch(`/applications/${id}`, {
    method: "DELETE",
  });
}

export async function syncApplicationWithGovPortal(id) {
  return apiFetch(`/applications/${id}/sync`, {
    method: "POST",
  });
}

export async function fetchGovApplications() {
  const data = await apiFetch("/applications/gov-sandbox");
  return data.data || [];
}

export async function updateGovApplication(application_number, scheme_name, status, remarks) {
  return apiFetch("/applications/gov-sandbox", {
    method: "POST",
    body: JSON.stringify({ application_number, scheme_name, status, remarks }),
  });
}
