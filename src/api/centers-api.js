const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

export async function fetchServiceCenters({ district = "", type = "all", search = "", lat = null, lng = null, limit = null } = {}) {
  const params = new URLSearchParams();
  if (district && district !== "All") params.set("district", district);
  if (type && type !== "all") params.set("type", type);
  if (search) params.set("search", search);
  if (limit) {
    params.set("limit", String(limit));
  } else {
    params.set("limit", district && district !== "All" ? "500" : "300");
  }
  if (lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)) {
    params.set("lat", String(lat));
    params.set("lng", String(lng));
  }

  const res = await fetch(`${API_BASE}/centers/nearby?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || "Failed to fetch service centers");
  }
  return data;
}
