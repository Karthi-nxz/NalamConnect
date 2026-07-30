require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function listModels() {
  try {
    const fetch = require("node-fetch"); // or use axios
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`);
    const data = await response.json();
    console.log("Available models:", data.models?.map(m => m.name).join(", ") || data);
  } catch(e) {
    console.error("Error fetching models:", e.message);
  }
}

listModels();
