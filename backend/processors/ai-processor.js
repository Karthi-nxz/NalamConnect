/**
 * AI Processor
 * Uses Claude API to:
 * 1. Extract structured eligibility JSON from plain text
 * 2. Classify scheme category/sector
 * 3. Generate citizen-friendly descriptions
 * 4. Translate to Hindi
 */
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "";
const CLAUDE_MODEL = "claude-haiku-4-20250514"; // Use Haiku for cost-efficiency in batch processing

// Simple in-memory cache to avoid reprocessing unchanged schemes
const processedCache = new Map();

/**
 * Process a single scheme with AI.
 */
async function processSchemeWithAI(scheme) {
  if (!ANTHROPIC_API_KEY || ANTHROPIC_API_KEY === "your_anthropic_api_key_here") {
    console.log("[AIProcessor] No API key configured — returning scheme without AI enhancement");
    return scheme;
  }

  const cacheKey = `${scheme.scheme_id}:${scheme.eligibility_text?.slice(0, 50)}`;
  if (processedCache.has(cacheKey)) {
    return { ...scheme, ...processedCache.get(cacheKey) };
  }

  const enhancements = {};

  try {
    // 1. Extract structured eligibility
    if (scheme.eligibility_text && scheme.eligibility_text.length > 20) {
      const structured = await extractEligibility(scheme.eligibility_text, scheme.name);
      if (structured) enhancements.eligibility_structured = JSON.stringify(structured);
    }

    // 2. Generate citizen-friendly description
    if (scheme.description && scheme.description.length > 30 && !scheme.description_simple) {
      const simple = await generateSimpleDescription(scheme);
      if (simple) enhancements.description_simple = simple;
    }

    // 3. Classify sector if not already set
    if (!scheme.sector || scheme.sector === "General") {
      const sector = await classifySector(scheme);
      if (sector) enhancements.sector = sector;
    }

    // 4. Generate Hindi name if not present
    if (!scheme.name_hindi && scheme.name) {
      const hindi = await translateToHindi(scheme.name);
      if (hindi) enhancements.name_hindi = hindi;
    }

    processedCache.set(cacheKey, enhancements);
  } catch (err) {
    console.error(`[AIProcessor] Error processing ${scheme.name}: ${err.message}`);
  }

  return { ...scheme, ...enhancements };
}

/**
 * Extract structured eligibility criteria from plain text using Claude.
 */
async function extractEligibility(text, schemeName) {
  const prompt = `You are processing Indian government scheme data. Extract structured eligibility criteria from the following text.

Scheme: ${schemeName}
Eligibility Text: ${text}

Return a JSON object with these fields (only include fields that are explicitly mentioned):
{
  "occupation": ["list", "of", "occupations"],  // e.g. ["Farmer", "Student"]
  "minimum_age": number,
  "maximum_age": number,
  "gender": ["Male", "Female", or "Any"],
  "income_range": { "max": number },  // annual household income in INR
  "max_income_lakhs": number,
  "area": ["Rural", "Urban", "Semi-urban"],
  "caste_categories": ["SC", "ST", "OBC", "General"],
  "land_owner": boolean,
  "max_land_hectares": number,
  "bank_account_required": boolean,
  "aadhaar_required": boolean,
  "citizenship": "Indian",
  "disability_eligible": boolean,
  "secc_listed": boolean,
  "income_category": ["BPL", "APL", "Low Income"],
  "notes": "any other important eligibility note"
}

Return ONLY the JSON object, no explanation.`;

  const response = await callClaude(prompt, 300);
  if (!response) return null;

  try {
    const cleaned = response.trim().replace(/^```json\n?/, "").replace(/\n?```$/, "");
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

/**
 * Generate a simple, citizen-friendly description.
 */
async function generateSimpleDescription(scheme) {
  const prompt = `Convert this government scheme description into a simple 2-sentence explanation that any Indian citizen can understand. Use plain language, avoid jargon.

Scheme: ${scheme.name}
Description: ${scheme.description}
Benefits: ${scheme.benefits_text || ""}

Write in English, maximum 50 words. Start with "Get" or "Apply for" or "Receive".`;

  return await callClaude(prompt, 100);
}

/**
 * Classify scheme into a sector.
 */
async function classifySector(scheme) {
  const SECTORS = ["Agriculture", "Health", "Housing", "Education", "Livelihood", "Women & Child", "Social Security", "Finance", "General"];

  const prompt = `Classify this Indian government scheme into exactly one sector.

Scheme: ${scheme.name}
Description: ${scheme.description || ""}
Ministry: ${scheme.ministry || ""}

Sectors: ${SECTORS.join(", ")}

Reply with ONLY the sector name, nothing else.`;

  const result = await callClaude(prompt, 20);
  if (result && SECTORS.includes(result.trim())) return result.trim();
  return null;
}

/**
 * Translate scheme name to Hindi using Claude.
 */
async function translateToHindi(name) {
  const prompt = `Translate this Indian government scheme name to Hindi. Many schemes already have official Hindi names — use those if you know them.

Scheme: ${name}

Reply with ONLY the Hindi name, nothing else.`;

  return await callClaude(prompt, 80);
}

/**
 * Make a Claude API call.
 */
async function callClaude(prompt, maxTokens = 500) {
  const fetch = require("node-fetch");

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: maxTokens,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Claude API ${response.status}: ${err}`);
    }

    const data = await response.json();
    return data.content?.[0]?.text?.trim() || null;
  } catch (err) {
    console.error(`[AIProcessor] Claude call failed: ${err.message}`);
    return null;
  }
}

/**
 * Process a batch of schemes with AI (with rate limiting).
 */
async function processSchemesBatch(schemes, batchSize = 5) {
  if (!ANTHROPIC_API_KEY || ANTHROPIC_API_KEY === "your_anthropic_api_key_here") {
    console.log("[AIProcessor] Skipping AI processing — no API key");
    return schemes;
  }

  console.log(`[AIProcessor] Processing ${schemes.length} schemes with AI (batch size: ${batchSize})...`);
  const results = [];

  for (let i = 0; i < schemes.length; i += batchSize) {
    const batch = schemes.slice(i, i + batchSize);
    const processed = await Promise.all(batch.map((s) => processSchemeWithAI(s)));
    results.push(...processed);

    // Rate limit: wait 1s between batches
    if (i + batchSize < schemes.length) {
      await new Promise((r) => setTimeout(r, 1000));
    }

    console.log(`[AIProcessor] Processed ${Math.min(i + batchSize, schemes.length)}/${schemes.length}`);
  }

  return results;
}

module.exports = { processSchemesBatch, processSchemeWithAI, extractEligibility };
