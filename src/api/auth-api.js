const API_URL = "http://localhost:3001/api";
const AUTH_STORAGE_KEY = "nalamconnect_auth_session";

async function parseJsonSafe(response) {
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

export async function sendOtp({ countryCode = "+91", mobile, name, isSignup = false }) {
  const response = await fetch(`${API_URL}/auth/send-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ countryCode, mobile, name, isSignup }),
  });
  return parseJsonSafe(response);
}

export async function verifyOtp({ countryCode = "+91", mobile, otp, name }) {
  const response = await fetch(`${API_URL}/auth/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ countryCode, mobile, otp, name }),
  });
  return parseJsonSafe(response);
}

export async function fetchCurrentUser(token) {
  const response = await fetch(`${API_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonSafe(response);
}

export async function logoutSession() {
  const session = getAuthSession();
  clearAuthSession();
  try {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
    });
  } catch {
    // Client-side session is already cleared
  }
}

export function saveAuthSession({ token, user }) {
  if (!token || !user) return;
  localStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      token,
      user: {
        user_id: user.user_id,
        name: user.name,
        country_code: user.country_code,
        mobile: user.mobile,
        phone: user.phone,
        is_verified: Boolean(user.is_verified),
      },
    })
  );
}

export function getAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}
