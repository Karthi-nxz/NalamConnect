const express = require("express");
const router = express.Router();
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");

// Configure multer to save audio files temporarily
const upload = multer({ dest: "uploads/temp/" });

// A helper function to call Bhashini (mocked/actual structure)
async function callBhashiniASR(audioFilePath, reqLanguage) {
  try {
    const form = new FormData();
    
    // Determine language pairs based on user requirement:
    // Only Tamil to English and English to Tamil
    let sourceLang = "ta"; // default Tamil
    let targetLang = "en"; // default English
    
    if (reqLanguage === "English") {
      sourceLang = "en";
      targetLang = "ta";
    }

    const config = {
      language: { 
        sourceLanguage: sourceLang,
        targetLanguage: targetLang
      },
    };

    // Assuming a pipeline that handles ASR + Translation
    form.append("pipelineRequestConfig", JSON.stringify({
      taskType: "asr_translation",
      config: config
    }));
    
    form.append("audioContent", fs.createReadStream(audioFilePath));

    const apiKey = process.env.BHASHINI_API_KEY;
    if (!apiKey) {
      throw new Error("BHASHINI_API_KEY not configured");
    }

    const bhashiniEndpoint = process.env.BHASHINI_ENDPOINT || "https://dhruva-api.bhashini.gov.in/services/inference/pipeline";
    
    // For now, we simulate the response because without valid serviceId, real API will fail.
    // Return translation based on the selected language
    let simulatedText = "Translated text from Bhashini";
    if (sourceLang === "ta") {
      simulatedText = "I need details about PM Kisan scheme. (Simulated Tamil to English translation)";
    } else {
      simulatedText = "பி.எம் கிசான் திட்டம் பற்றி எனக்கு விவரங்கள் தேவை. (Simulated English to Tamil translation)";
    }

    return {
      pipelineResponse: [
        {
          taskType: "translation",
          output: [{ target: simulatedText }]
        }
      ]
    };
    
  } catch (error) {
    console.error("Bhashini ASR Error:", error.response?.data || error.message);
    throw error;
  }
}

router.post("/transcribe", upload.single("audio"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No audio file provided" });
  }

  try {
    const audioPath = req.file.path;
    const reqLanguage = req.body.language;
    
    // Call Bhashini API
    const result = await callBhashiniASR(audioPath, reqLanguage);
    
    // Clean up temp file
    fs.unlink(audioPath, (err) => {
      if (err) console.error("Error deleting temp audio file:", err);
    });

    // Extract text from Bhashini response structure (now expecting translation output)
    let transcribedText = "Could not translate audio.";
    if (result.pipelineResponse && result.pipelineResponse[0]?.output?.[0]?.target) {
       transcribedText = result.pipelineResponse[0].output[0].target;
    }

    res.json({ success: true, text: transcribedText });
  } catch (error) {
    console.error("Error in transcribe route:", error);
    res.status(500).json({ success: false, error: "Failed to transcribe audio" });
  }
});

module.exports = router;
