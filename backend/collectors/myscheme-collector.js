/**
 * MyScheme.gov.in Collector
 * Integrates directly with the official myScheme search API to fetch latest scheme data.
 */
const BaseCollector = require("./base-collector");
const { fetchMySchemeDetail } = require("../services/myscheme-url-resolver");

const MYSCHEME_BASE = "https://www.myscheme.gov.in";
const MYSCHEME_API_HOST = "api.myscheme.gov.in";

class MySchemeCollector extends BaseCollector {
  constructor() {
    super("MySchemeCollector", "myscheme");
  }

  async collect() {
    this.log("Starting collection from myScheme.gov.in API with pagination...");
    const allSchemes = [];
    const seen = new Set();

    try {
      // Fetch 3 pages of 100 schemes each to get 300 schemes
      const pagesToFetch = 3;
      const pageSize = 100;

      for (let i = 0; i < pagesToFetch; i++) {
        const from = i * pageSize;
        this.log(`Fetching schemes ${from + 1} to ${from + pageSize}...`);
        const apiSchemes = await this.collectViaSearchAPI(from, pageSize);
        
        for (const s of apiSchemes) {
          if (!seen.has(s.scheme_id)) {
            seen.add(s.scheme_id);
            allSchemes.push(s);
          }
        }
        
        // Brief pause between requests to be polite to the API
        if (i < pagesToFetch - 1) {
          await this.sleep(1000);
        }
      }
      this.log(`Successfully collected ${allSchemes.length} schemes from myScheme API.`);
      await this.enrichRegistrationUrls(allSchemes);
    } catch (err) {
      this.logError(`myScheme collection failed: ${err.message}`);
    }

    return allSchemes;
  }

  async enrichRegistrationUrls(schemes, concurrency = 10) {
    let updated = 0;
    for (let i = 0; i < schemes.length; i += concurrency) {
      const batch = schemes.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async (scheme) => {
          const slug = scheme.scheme_id.replace(/^myscheme-/, "");
          if (!slug) return;
          try {
            const detail = await fetchMySchemeDetail(slug);
            if (detail?.application_url) {
              scheme.application_url = detail.application_url;
              updated++;
            }
            if (detail?.application_process && !scheme.application_process) {
              scheme.application_process = detail.application_process;
            }
          } catch {
            // Keep default URL if detail fetch fails
          }
        })
      );
    }
    this.log(`Enriched direct registration URLs for ${updated}/${schemes.length} myScheme records.`);
  }

  /**
   * Fetches schemes directly from myScheme's Elasticsearch search API.
   * This matches the exact queries made by the myScheme search portal.
   */
  async collectViaSearchAPI(from = 0, size = 100) {
    const schemes = [];
    const qParam = JSON.stringify([]);
    const url = `https://${MYSCHEME_API_HOST}/search/v4/schemes?lang=en&q=${encodeURIComponent(qParam)}&from=${from}&size=${size}`;

    const response = await this.fetchJson(url, {
      headers: {
        "x-api-key": "tYTy5eEhlu9rFjyxuCr7ra7ACp4dv1RH8gWuHTDc",
        "Origin": MYSCHEME_BASE,
        "Referer": MYSCHEME_BASE + "/",
        "Accept": "application/json, text/plain, */*",
      },
    });

    if (!response || !response.data || !response.data.hits || !response.data.hits.items) {
      throw new Error(`Response for from=${from} was empty or in an unexpected format`);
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
