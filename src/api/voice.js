const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

function getExtensionFromMime(mimeType = "") {
  const clean = mimeType.split(";")[0].trim().toLowerCase();
  if (clean === "audio/mp4" || clean === "audio/m4a") return "m4a";
  if (clean === "audio/ogg") return "ogg";
  if (clean === "audio/wav") return "wav";
  if (clean === "audio/mpeg" || clean === "audio/mp3") return "mp3";
  return "webm";
}

/**
 * Transcribes recorded audio blob using the backend Speech-to-Text endpoint.
 * @param {Blob} audioBlob - The recorded audio blob from MediaRecorder
 * @param {string} language - "Auto" | "English" | "தமிழ்"
 * @returns {Promise<{ text: string, noSpeech: boolean, message?: string }>}
 */
export async function transcribeAudio(audioBlob, language = "Auto") {
  if (!audioBlob || audioBlob.size === 0) {
    throw new Error("No audio recorded. Please speak into your microphone and try again.");
  }

  const ext = getExtensionFromMime(audioBlob.type);
  const formData = new FormData();
  formData.append("audio", audioBlob, `recording.${ext}`);
  formData.append("language", language);

  const response = await fetch(`${BASE_URL}/voice/transcribe`, {
    method: "POST",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.error || `Speech transcription failed (${response.status})`);
  }

  return {
    text: (data.text || "").trim(),
    noSpeech: Boolean(data.noSpeech),
    message: data.message || "",
  };
}
