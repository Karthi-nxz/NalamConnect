/**
 * MyScheme.gov.in Collector
 * Integrates directly with the official myScheme search API to fetch latest scheme data.
 */
const BaseCollector = require("./base-collector");

const MYSCHEME_BASE = "https://www.myscheme.gov.in";
const MYSCHEME_API_HOST = "api.myscheme.gov.in";

class MySchemeCollector extends BaseCollector {
  constructor() {
    super("MySchemeCollector", "myscheme");
  }

  async collect() {
    this.log("Starting collection from myScheme.gov.in API...");
    const allSchemes = [];
    const seen = new Set();

    try {
      const apiSchemes = await this.collectViaSearchAPI();
      for (const s of apiSchemes) {
        if (!seen.has(s.scheme_id)) {
          seen.add(s.scheme_id);
          allSchemes.push(s);
        }
      }
      this.log(`Successfully collected ${allSchemes.length} schemes from myScheme API.`);
    } catch (err) {
      this.logError(`myScheme collection failed: ${err.message}`);
    }

    return allSchemes;
  }

  /**
   * Fetches schemes directly from myScheme's Elasticsearch search API.
   * This matches the exact queries made by the myScheme search portal.
   */
  async collectViaSearchAPI() {
    const schemes = [];
    const pageSize = 100; // Fetch top 100 schemes
    const qParam = JSON.stringify([]);
    const url = `https://${MYSCHEME_API_HOST}/search/v4/schemes?lang=en&q=${encodeURIComponent(qParam)}&from=0&size=${pageSize}`;

    const response = await this.fetchJson(url, {
      headers: {
        "x-api-key": "tYTy5eEhlu9rFjyxuCr7ra7ACp4dv1RH8gWuHTDc",
        "Origin": MYSCHEME_BASE,
        "Referer": MYSCHEME_BASE + "/",
        "Accept": "application/json, text/plain, */*",
      },
    });

    if (!response || !response.data || !response.data.hits || !response.data.hits.items) {
      throw new Error("Response was empty or in an unexpected format");
    }

    for (const item of response.data.hits.items) {
      const parsed = this.parseMySchemeV4Record(item);
      if (parsed) {
        schemes.push(parsed);
      }
    }

    return schemes;
  }

  parseMySchemeV4Record(item) {
    if (!item || !item.fields) return null;
    const f = item.fields;
    const name = f.schemeName || f.schemeShortTitle || "";
    if (!name) return null;

    const tagsStr = Array.isArray(f.tags) ? f.tags.join(", ") : "";
    const sector = f.schemeCategory && f.schemeCategory[0] ? f.schemeCategory[0] : "General";

    return this.normalize({
      scheme_id: "myscheme-" + (f.slug || this.generateId(name)),
      name,
      ministry: f.nodalMinistryName || (f.level === "State" ? `${f.beneficiaryState[0] || "State"} Government` : "Government of India"),
      description: f.briefDescription || "",
      eligibility_text: `Target Groups: ${tagsStr || "General"}. Beneficiary State: ${f.beneficiaryState ? f.beneficiaryState.join(", ") : "All India"}.`,
      benefits_text: "Refer to the official guidelines for details on benefits and financial assistance under this scheme.",
      required_documents: [],
      official_url: `${MYSCHEME_BASE}/schemes/${f.slug || ""}`,
      sector: sector,
    });
  }
}

module.exports = MySchemeCollector;
