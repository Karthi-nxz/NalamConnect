import { getAuthSession } from "./auth-api";

const API_URL = "http://localhost:3001/api";

function authHeaders(extra = {}) {
  const token = getAuthSession()?.token;
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

export async function uploadDocumentForOCR(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/profile/ocr`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Failed to process document");
  }

  const data = await response.json();
  return data.extracted_data;
}

export async function getUserDocuments() {
  const response = await fetch(`${API_URL}/profile/documents`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Failed to fetch documents");
  }
  return response.json();
}

export async function getProfile() {
  const response = await fetch(`${API_URL}/profile`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Failed to fetch profile");
  }
  return response.json();
}

export async function createProfile(profileData) {
  const response = await fetch(`${API_URL}/profile`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(profileData),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || "Failed to create profile");
    err.status = response.status;
    throw err;
  }
  return data;
}

export async function saveProfileUpdate(profileData) {
  const response = await fetch(`${API_URL}/profile`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(profileData),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || "Failed to update profile");
    err.status = response.status;
    throw err;
  }
  return data;
}

// Compatibility helper used by FormFillerPage
export async function updateProfile(_userId, profileData) {
  try {
    return await saveProfileUpdate(profileData);
  } catch (err) {
    if (err.status === 404) {
      return createProfile(profileData);
    }
    throw err;
  }
}

export async function saveDocumentMetadata(_userId, file, extractedData) {
  const formData = new FormData();
  if (file) formData.append("file", file);
  formData.append("document_type", extractedData.document_type || "Unknown");
  formData.append("extracted_data", JSON.stringify(extractedData));

  const response = await fetch(`${API_URL}/profile/documents`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });

  if (!response.ok) throw new Error("Failed to save document metadata");
  return response.json();
}

export async function getDocumentChecklist() {
  const response = await fetch(`${API_URL}/profile/checklist`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Failed to fetch document checklist");
  }
  return response.json();
}

export async function updateDocumentChecklistItem({ scheme_id, document_name, status }) {
  const response = await fetch(`${API_URL}/profile/checklist`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ scheme_id, document_name, status }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Failed to update document checklist");
  }
  return data;
}
