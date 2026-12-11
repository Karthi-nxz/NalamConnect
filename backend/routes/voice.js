const express = require("express");
const router = express.Router();
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const TEMP_UPLOAD_DIR = path.join(__dirname, "../uploads/temp");
fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });

const upload = multer({
  dest: TEMP_UPLOAD_DIR,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB max audio clip
});

function getMimeType(file) {
  const raw = (file?.mimetype || "").split(";")[0].trim().toLowerCase();
  if (raw && raw.startsWith("audio/")) return raw;
  const ext = path.extname(file?.originalname || "").toLowerCase();
  if (ext === ".mp3") return "audio/mp3";
  if (ext === ".wav") return "audio/wav";
  if (ext === ".ogg") return "audio/ogg";
  if (ext === ".mp4" || ext === ".m4a") return "audio/mp4";
  return "audio/webm";
}

function buildTranscriptionPrompt(language = "Auto") {
  const lang = String(language || "Auto").trim().toLowerCase();
  if (lang === "english" || lang === "en" || lang === "en-in") {
    return [
      "You are a verbatim speech-to-text transcriber.",
      "Transcribe the exact spoken English words in this audio (including any Tamil scheme names such as Kalaignar Magalir Urimai Thittam, Pudhumai Penn, Naan Mudhalvan, Tamil Pudhalvan, etc.).",
      "Do NOT translate, summarize, answer the question, or add any commentary.",
      "Return ONLY the exact transcribed text.",
      "If the audio contains only silence, background noise, or no intelligible speech, return exactly: [NO_SPEECH]",
    ].join(" ");
  }
  if (lang === "தமிழ்" || lang === "tamil" || lang === "ta" || lang === "ta-in") {
    return [
      "You are a verbatim speech-to-text transcriber for Tamil speech.",
      "Transcribe the exact spoken Tamil words accurately in Tamil script (keep English scheme names or technical words naturally if spoken in English).",
      "Do NOT translate, summarize, answer the question, or add any commentary.",
      "Return ONLY the exact transcribed text.",
      "If the audio contains only silence, background noise, or no intelligible speech, return exactly: [NO_SPEECH]",
    ].join(" ");
  }
  return [
    "You are a verbatim multilingual speech-to-text transcriber supporting English, Tamil, and mixed Tamil-English (Tanglish).",
    "Automatically detect the spoken language(s) and transcribe the exact spoken words accurately.",
    "If spoken purely in English, transcribe in English. If spoken purely in Tamil, transcribe in Tamil script. If spoken in mixed Tamil-English (Tanglish), preserve the natural spoken words clearly (English words in English, Tamil words in Tamil or natural Tanglish).",
    "Do NOT translate, summarize, answer the question, or add any commentary or quotes.",
    "Return ONLY the exact transcribed text.",
    "If the audio contains only silence, background noise, or no intelligible speech, return exactly: [NO_SPEECH]",
  ].join(" ");
}

async function transcribeWithGemini(audioBuffer, mimeType, language) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "dummy") {
    const err = new Error("Speech-to-text backend is not configured (missing GEMINI_API_KEY).");
    err.code = "STT_NOT_CONFIGURED";
    throw err;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const modelsToTry = ["gemini-2.5-flash", "gemini-3.5-flash"];
  let lastErr = null;

  for (const modelName of modelsToTry) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent([
        { text: buildTranscriptionPrompt(language) },
        {
          inlineData: {
            mimeType,
            data: audioBuffer.toString("base64"),
          },
        },
      ]);
      const rawText = result?.response?.text?.() || "";
      return rawText.trim();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Speech-to-text model failed");
}

router.post("/transcribe", upload.single("audio"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: "No audio file provided." });
  }

  const audioPath = req.file.path;
  try {
    if (!req.file.size || req.file.size < 250) {
      return res.json({
        success: true,
        text: "",
        noSpeech: true,
        message: "Recording was too short or silent. Please speak clearly and try again.",
      });
    }

    const audioBuffer = await fs.promises.readFile(audioPath);
    const mimeType = getMimeType(req.file);
    const reqLanguage = req.body?.language || "Auto";

    const transcribed = await transcribeWithGemini(audioBuffer, mimeType, reqLanguage);
    const cleaned = transcribed.replace(/^["'`]+|["'`]+$/g, "").trim();

    if (!cleaned || /^\[?NO_SPEECH\]?$/i.test(cleaned)) {
      return res.json({
        success: true,
        text: "",
        noSpeech: true,
        message: "No speech detected in the recording. Please speak clearly and try again.",
      });
    }

    return res.json({
      success: true,
      text: cleaned,
      noSpeech: false,
      language: reqLanguage,
    });
  } catch (error) {
    console.error("[Voice] Transcription error:", error.message);
    const status = error.code === "STT_NOT_CONFIGURED" ? 503 : 500;
    return res.status(status).json({
      success: false,
      error: error.message || "Failed to transcribe audio. Please try again.",
    });
  } finally {
    fs.promises.unlink(audioPath).catch(() => {});
  }
});

module.exports = router;
