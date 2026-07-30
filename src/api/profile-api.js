const API_URL = "http://localhost:3001/api";

export async function uploadDocumentForOCR(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/profile/default_user/ocr`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Failed to process document");
  }

  const data = await response.json();
  return data.extracted_data;
}

export async function getUserDocuments(userId) {
  const response = await fetch(`${API_URL}/profile/${userId}/documents`);
  if (!response.ok) throw new Error("Failed to fetch documents");
  return response.json();
}

export async function getProfile(userId) {
  const response = await fetch(`${API_URL}/profile/${userId}`);
  if (!response.ok) throw new Error("Failed to fetch profile");
  return response.json();
}

export async function updateProfile(userId, profileData) {
  const response = await fetch(`${API_URL}/profile/${userId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profileData),
  });
  if (!response.ok) throw new Error("Failed to update profile");
  return response.json();
}

export async function saveDocumentMetadata(userId, file, extractedData) {
  const formData = new FormData();
  if (file) formData.append("file", file);
  formData.append("document_type", extractedData.document_type || "Unknown");
  formData.append("extracted_data", JSON.stringify(extractedData));

  const response = await fetch(`${API_URL}/profile/${userId}/documents`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) throw new Error("Failed to save document metadata");
  return response.json();
}
