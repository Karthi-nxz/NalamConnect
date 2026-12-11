/**
 * BaseCollector - Abstract base class for all government data collectors.
 * Provides common fetch, retry, rate limiting, and normalization utilities.
 */
class BaseCollector {
  constructor(name, sourceId) {
    this.name = name;
    this.sourceId = sourceId;
    this.delayMs = parseInt(process.env.SCRAPE_DELAY_MS || "2000", 10);
    this.maxRetries = 3;
  }

  /**
   * Override in subclass to collect schemes.
   * Must return an array of normalized scheme objects.
   */
  async collect() {
    throw new Error(`${this.name}.collect() must be implemented`);
  }

  /**
   * Fetch a URL with retries and rate limiting.
   */
  async fetchUrl(url, options = {}) {
    const fetch = require("node-fetch");

    const defaultHeaders = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "application/json, text/html, */*",
    };

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        await this.sleep(this.delayMs * (attempt - 1)); // progressive delay
        const response = await fetch(url, {
          ...options,
          headers: { ...defaultHeaders, ...(options.headers || {}) },
          timeout: 15000,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return response;
      } catch (err) {
        this.log(`Attempt ${attempt}/${this.maxRetries} failed for ${url}: ${err.message}`);
        if (attempt === this.maxRetries) throw err;
        await this.sleep(2000 * attempt);
      }
    }
  }

  /**
   * Fetch JSON from a URL.
   */
  async fetchJson(url, options = {}) {
    const res = await this.fetchUrl(url, options);
    return res.json();
  }

  /**
   * Fetch HTML text from a URL.
   */
  async fetchHtml(url, options = {}) {
    const res = await this.fetchUrl(url, options);
    return res.text();
  }

  /**
   * Normalize a raw scheme object into the standard database format.
   */
  normalize(raw) {
    return {
      scheme_id: raw.scheme_id || this.generateId(raw.name),
      name: this.cleanText(raw.name || ""),
      name_hindi: raw.name_hindi || null,
      ministry: this.normalizeMinistry(raw.ministry || raw.department || ""),
      department: raw.department || null,
      category: raw.category || "General",
      sector: raw.sector || this.inferSector(raw),
      description: this.cleanText(raw.description || ""),
      description_simple: raw.description_simple || null,
      eligibility_text: this.cleanText(raw.eligibility_text || raw.eligibility || ""),
      eligibility_structured: raw.eligibility_structured || "{}",
      benefits_text: this.cleanText(raw.benefits_text || raw.benefits || ""),
      benefits_amount: raw.benefits_amount || null,
      required_documents: this.normalizeDocuments(raw.required_documents || raw.documents || []),
      application_process: this.cleanText(raw.application_process || ""),
      official_url: this.validateUrl(raw.official_url || raw.url || ""),
      application_url: this.validateUrl(raw.application_url || raw.official_url || raw.url || ""),
      helpline: raw.helpline || null,
      source_portal: this.sourceId,
      is_active: raw.is_active !== undefined ? raw.is_active : 1,
    };
  }

  /**
   * Generate a stable ID from the scheme name.
   */
  generateId(name) {
    return (
      this.sourceId +
      "-" +
      (name || "unknown")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40)
    );
  }

  /**
   * Clean and trim text.
   */
  cleanText(text) {
    if (!text) return "";
    return text
      .replace(/\s+/g, " ")
      .replace(/[^\x20-\x7E\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF]/g, " ")
      .trim();
  }

  /**
   * Normalize ministry names to standard forms.
   */
  normalizeMinistry(ministry) {
    const MAP = {
      "social welfare":       "Dept of Social Welfare & Women Empowerment, TN",
      "women empowerment":    "Dept of Social Welfare & Women Empowerment, TN",
      "agriculture":          "Agriculture Department, Tamil Nadu",
      "agri":                 "Agriculture Department, Tamil Nadu",
      "horticulture":         "Horticulture Department, Tamil Nadu",
      "fisheries":            "Fisheries Department, Tamil Nadu",
      "animal husbandry":     "Animal Husbandry Department, Tamil Nadu",
      "health":               "Dept of Health & Family Welfare, Tamil Nadu",
      "family welfare":       "Dept of Health & Family Welfare, Tamil Nadu",
      "school education":     "Dept of School Education, Tamil Nadu",
      "higher education":     "Dept of Higher Education, Tamil Nadu",
      "skill development":    "Dept of Skill Development, Tamil Nadu",
      "labour":               "Labour Welfare Department, Tamil Nadu",
      "employment":           "Employment & Training Dept, Tamil Nadu",
      "msme":                 "MSME Department, Tamil Nadu",
      "industries":           "Industries Department, Tamil Nadu",
      "housing":              "Tamil Nadu Housing Board (TNHB)",
      "tnhb":                 "Tamil Nadu Housing Board (TNHB)",
      "rural development":    "Rural Development & Panchayati Raj, Tamil Nadu",
      "panchayat":            "Rural Development & Panchayati Raj, Tamil Nadu",
      "tnrd":                 "Rural Development & Panchayati Raj, Tamil Nadu",
      "bc mbc":               "BC, MBC & Minorities Welfare Department, TN",
      "backward class":       "BC, MBC & Minorities Welfare Department, TN",
      "adi dravidar":         "Adi Dravidar & Tribal Welfare Dept, TN",
      "tribal":               "Adi Dravidar & Tribal Welfare Dept, TN",
      "transport":            "Transport Department, Tamil Nadu",
      "revenue":              "Revenue Department, Tamil Nadu",
      "tnega":                "Tamil Nadu e-Governance Agency (TNeGA)",
    };

    const lower = ministry.toLowerCase();
    for (const [key, val] of Object.entries(MAP)) {
      if (lower.includes(key)) return val;
    }
    return ministry || "Government of Tamil Nadu";
  }

  /**
   * Infer scheme sector from name/description keywords.
   */
  inferSector(raw) {
    const text = `${raw.name || ""} ${raw.description || ""} ${raw.ministry || ""}`.toLowerCase();
    if (/magalir|women|girl|child|mahila|maternity|widow|penn scheme|amma/.test(text))  return "Women & Child";
    if (/farmer|kisan|agri|crop|soil|irrigation|uzhavar|fisheries|horticulture|animal/.test(text)) return "Agriculture";
    if (/health|medical|hospital|disease|cmchis|maruthuvam|maternity/.test(text))       return "Health";
    if (/scholar|student|education|school|college|study|laptop|bicycle|breakfast|pudhumai/.test(text)) return "Education";
    if (/house|illam|housing|shelter|pucca|tnhb/.test(text))                            return "Housing";
    if (/vendor|employment|job|work|skill|mudhalvan|training|placement|msme/.test(text)) return "Employment";
    if (/pension|old age|senior|disability|divyang|sc |st |bc |mbc |adi dravidar|tribal/.test(text)) return "Social Security";
    if (/rural|village|panchayat|tnrd|thai scheme|habitation/.test(text))               return "Rural Development";
    return "General";
  }

  /**
   * Normalize document list — standardize common aliases.
   */
  normalizeDocuments(docs) {
    if (!Array.isArray(docs)) {
      if (typeof docs === "string") {
        try { docs = JSON.parse(docs); } catch { docs = docs.split(",").map(d => d.trim()); }
      } else {
        return "[]";
      }
    }

    const ALIASES = {
      "aadhar": "Aadhaar Card",
      "aadhaar card": "Aadhaar Card",
      "uid": "Aadhaar Card",
      "unique id": "Aadhaar Card",
      "ration card": "Ration Card",
      "bpl card": "BPL Certificate",
      "income cert": "Income Certificate",
      "income proof": "Income Certificate",
      "bank passbook": "Bank Passbook",
      "bank account": "Bank Account",
      "land record": "Land Ownership Records",
      "patta": "Land Ownership Records",
    };

    const normalized = docs.map((doc) => {
      const lower = (doc || "").toLowerCase().trim();
      for (const [alias, standard] of Object.entries(ALIASES)) {
        if (lower.includes(alias)) return standard;
      }
      return doc.trim();
    });

    return JSON.stringify([...new Set(normalized)].filter(Boolean));
  }

  /**
   * Validate and fix URL format.
   */
  validateUrl(url) {
    if (!url) return null;
    url = url.trim();
    if (!url.startsWith("http")) url = "https://" + url;
    try {
      new URL(url);
      return url;
    } catch {
      return null;
    }
  }

  /**
   * Sleep utility.
   */
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Logging utility.
   */
  log(msg) {
    console.log(`[${this.name}] ${msg}`);
  }

  logError(msg) {
    console.error(`[${this.name}] ERROR: ${msg}`);
  }
}

module.exports = BaseCollector;
