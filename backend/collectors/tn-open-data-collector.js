/**
 * TN Open Data Collector
 * Directly calls Tamil Nadu Open Government Data Portal (tn.data.gov.in) CKAN API.
 * No Python scraper needed — it's a pure JSON REST API.
 */
const BaseCollector = require("./base-collector");

const TN_OPEN_DATA_API = "https://tn.data.gov.in/api/3/action";

const WELFARE_QUERIES = [
  "welfare scheme",
  "social welfare",
  "beneficiary",
  "scheme Tamil Nadu",
];

class TNOpenDataCollector extends BaseCollector {
  constructor() {
    super("TNOpenDataCollector", "tn_open_data");
  }

  async collect() {
    this.log("Fetching from Tamil Nadu Open Government Data Portal...");
    const allSchemes = [];
    const seen = new Set();

    for (const query of WELFARE_QUERIES) {
      try {
        const packages = await this.searchPackages(query);
        for (const pkg of packages) {
          const scheme = this.packageToScheme(pkg);
          if (scheme && !seen.has(scheme.scheme_id)) {
            seen.add(scheme.scheme_id);
            allSchemes.push(scheme);
          }
        }
        await this.sleep(this.delayMs);
      } catch (err) {
        this.logError(`Query '${query}' failed: ${err.message}`);
      }
    }

    this.log(`Found ${allSchemes.length} welfare datasets`);
    return allSchemes;
  }

  async searchPackages(query) {
    const url = `${TN_OPEN_DATA_API}/package_search?q=${encodeURIComponent(query)}&rows=20`;
    try {
      const data = await this.fetchJson(url);
      if (!data || !data.success) return [];
      return data.result?.results || [];
    } catch {
      return [];
    }
  }

  packageToScheme(pkg) {
    const title = pkg.title || pkg.name || "";
    if (!title || title.length < 5) return null;

    const org  = pkg.organization || {};
    const dept = org.title || "Government of Tamil Nadu";
    const resources = pkg.resources || [];
    const dataUrl = (resources.find((r) => ["CSV","JSON","XLSX","XLS"].includes(r.format?.toUpperCase())) || {}).url || "";

    return this.normalize({
      scheme_id:    `tn-opendata-${pkg.id || this.generateId(title)}`,
      name:         `[Dataset] ${title}`,
      ministry:     dept,
      description:  pkg.notes || `Open government dataset: ${title}`,
      eligibility_text: "Available to all citizens and researchers",
      benefits_text:    `Access to government data: ${title}`,
      official_url:     `https://tn.data.gov.in/dataset/${pkg.name || ""}`,
      application_url:  dataUrl,
      sector:           "General",
      category:         "Open Data",
      source_portal:    this.sourceId,
    });
  }
}

module.exports = TNOpenDataCollector;
