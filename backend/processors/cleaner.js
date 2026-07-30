/**
 * Data Cleaner
 * Normalizes, deduplicates, and validates scheme data before AI processing.
 */

// ─── Ministry Name Normalization Map ─────────────────────────────────────────
const MINISTRY_MAP = {
  "moafw": "Ministry of Agriculture & Farmers Welfare",
  "agriculture": "Ministry of Agriculture & Farmers Welfare",
  "moh": "Ministry of Health & Family Welfare",
  "mohfw": "Ministry of Health & Family Welfare",
  "health": "Ministry of Health & Family Welfare",
  "mord": "Ministry of Rural Development",
  "rural development": "Ministry of Rural Development",
  "moe": "Ministry of Education",
  "education": "Ministry of Education",
  "mohua": "Ministry of Housing & Urban Affairs",
  "housing": "Ministry of Housing & Urban Affairs",
  "mof": "Ministry of Finance",
  "finance": "Ministry of Finance",
  "mopng": "Ministry of Petroleum & Natural Gas",
  "petroleum": "Ministry of Petroleum & Natural Gas",
  "mowcd": "Ministry of Women & Child Development",
  "women": "Ministry of Women & Child Development",
  "mosje": "Ministry of Social Justice & Empowerment",
  "social justice": "Ministry of Social Justice & Empowerment",
  "mota": "Ministry of Tribal Affairs",
  "tribal": "Ministry of Tribal Affairs",
  "moma": "Ministry of Minority Affairs",
  "minority": "Ministry of Minority Affairs",
  "mol": "Ministry of Labour & Employment",
  "labour": "Ministry of Labour & Employment",
  "msde": "Ministry of Skill Development & Entrepreneurship",
  "skill": "Ministry of Skill Development & Entrepreneurship",
};

// ─── Document Name Standardization ────────────────────────────────────────────
const DOCUMENT_ALIASES = {
  "aadhar": "Aadhaar Card",
  "aadhaar": "Aadhaar Card",
  "aadhar card": "Aadhaar Card",
  "aadhaar card": "Aadhaar Card",
  "uid card": "Aadhaar Card",
  "unique identification": "Aadhaar Card",
  "pan": "PAN Card",
  "pan card": "PAN Card",
  "permanent account number": "PAN Card",
  "ration card": "Ration Card",
  "bpl card": "BPL Certificate",
  "below poverty line": "BPL Certificate",
  "income certificate": "Income Certificate",
  "income proof": "Income Certificate",
  "salary slip": "Income Certificate",
  "bank passbook": "Bank Passbook",
  "bank account": "Bank Passbook",
  "bank details": "Bank Passbook",
  "land record": "Land Ownership Records",
  "patta": "Land Ownership Records",
  "khata": "Land Ownership Records",
  "7/12": "Land Ownership Records",
  "caste certificate": "Caste Certificate",
  "sc/st certificate": "Caste Certificate",
  "obc certificate": "Caste Certificate",
  "birth certificate": "Birth Certificate",
  "age proof": "Age Proof",
  "photo": "Passport Photo",
  "photograph": "Passport Photo",
  "passport photo": "Passport Photo",
  "disability certificate": "Disability Certificate",
  "pwd certificate": "Disability Certificate",
  "bonafide": "Bonafide Certificate",
  "school certificate": "Bonafide Certificate",
  "marksheet": "Marksheet / Grade Card",
  "mark sheet": "Marksheet / Grade Card",
  "grade card": "Marksheet / Grade Card",
  "result": "Marksheet / Grade Card",
};

function standardizeDocument(doc) {
  const lower = (doc || "").toLowerCase().trim();
  for (const [alias, standard] of Object.entries(DOCUMENT_ALIASES)) {
    if (lower.includes(alias)) return standard;
  }
  return doc.trim();
}

function standardizeMinistry(ministry) {
  if (!ministry) return "Government of India";
  const lower = ministry.toLowerCase();
  for (const [key, val] of Object.entries(MINISTRY_MAP)) {
    if (lower.includes(key)) return val;
  }
  // Title case the result if no match
  return ministry
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function cleanText(text) {
  if (!text) return "";
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ") // strip HTML tags
    .replace(/\s+/g, " ")
    .trim();
}

function validateUrl(url) {
  if (!url) return null;
  url = url.trim();
  if (!url.startsWith("http")) url = "https://" + url;
  try {
    const u = new URL(url);
    // Block known bad patterns
    if (u.hostname === "localhost" || u.hostname === "example.com") return null;
    return url;
  } catch {
    return null;
  }
}

function cleanDocuments(docs) {
  if (!docs) return [];
  let arr = docs;
  if (typeof docs === "string") {
    try { arr = JSON.parse(docs); } catch { arr = docs.split(/[,;]/).map((d) => d.trim()); }
  }
  if (!Array.isArray(arr)) return [];

  return [...new Set(arr.map(standardizeDocument).filter(Boolean))];
}

/**
 * Clean a single scheme object.
 */
function cleanScheme(scheme) {
  const cleaned = {
    ...scheme,
    name: cleanText(scheme.name),
    name_hindi: scheme.name_hindi ? cleanText(scheme.name_hindi) : null,
    ministry: standardizeMinistry(scheme.ministry),
    description: cleanText(scheme.description),
    description_simple: scheme.description_simple ? cleanText(scheme.description_simple) : null,
    eligibility_text: cleanText(scheme.eligibility_text),
    benefits_text: cleanText(scheme.benefits_text),
    benefits_amount: scheme.benefits_amount ? cleanText(scheme.benefits_amount) : null,
    application_process: cleanText(scheme.application_process),
    official_url: validateUrl(scheme.official_url),
    application_url: validateUrl(scheme.application_url),
    helpline: scheme.helpline ? cleanText(scheme.helpline) : null,
  };

  // Clean documents
  const rawDocs = (() => {
    if (!scheme.required_documents) return [];
    if (typeof scheme.required_documents === "string") {
      try { return JSON.parse(scheme.required_documents); } catch { return []; }
    }
    return scheme.required_documents;
  })();
  cleaned.required_documents = JSON.stringify(cleanDocuments(rawDocs));

  // Skip schemes with no name
  if (!cleaned.name || cleaned.name.length < 3) return null;

  return cleaned;
}

/**
 * Clean an array of schemes.
 */
function cleanSchemes(schemes) {
  const cleaned = [];
  let skipped = 0;

  for (const scheme of schemes) {
    const c = cleanScheme(scheme);
    if (c) {
      cleaned.push(c);
    } else {
      skipped++;
    }
  }

  console.log(`[Cleaner] Cleaned ${cleaned.length} schemes, skipped ${skipped}`);
  return cleaned;
}

module.exports = { cleanSchemes, cleanScheme, standardizeDocument, standardizeMinistry, cleanDocuments };
