const BASE_URL = "http://localhost:3001";

/**
 * Transcribes audio blob using the backend voice endpoint
 * @param {Blob} audioBlob - The recorded audio blob
 * @returns {Promise<string>} The transcribed text
 */
export async function transcribeAudio(audioBlob, language = "English") {
  try {
    const formData = new FormData();
    formData.append("audio", audioBlob, "recording.webm");
    formData.append("language", language);

    const response = await fetch(`${BASE_URL}/api/voice/transcribe`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.text || "";
  } catch (error) {
    console.error("Transcription error:", error);
    throw error;
  }
}
