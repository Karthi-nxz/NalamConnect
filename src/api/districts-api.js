const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

export async function fetchAllDistricts() {
  const res = await fetch(`${API_BASE}/districts`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || "Failed to load Tamil Nadu districts");
  }
  return data.districts || [];
}

export async function exploreDistrict(district, profile = {}) {
  const res = await fetch(`${API_BASE}/districts/${encodeURIComponent(district)}/explore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profile }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || "Failed to explore district");
  }
  return data;
}
