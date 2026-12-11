const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

export async function fetchSchemeCalendar({ year, month, eventType = "all", sector = "All", search = "" } = {}) {
  const params = new URLSearchParams();
  if (year) params.set("year", String(year));
  if (month) params.set("month", String(month));
  if (eventType && eventType !== "all") params.set("eventType", eventType);
  if (sector && sector !== "All") params.set("sector", sector);
  if (search) params.set("search", search);

  const res = await fetch(`${API_BASE}/calendar?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || "Failed to load scheme calendar");
  }
  return data;
}
