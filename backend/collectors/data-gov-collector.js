/**
 * Data.gov.in Collector
 * Uses the official Open Government Data Platform API to fetch scheme datasets.
 * API docs: https://data.gov.in/help/how-use-datasets-apis
 */
const BaseCollector = require("./base-collector");

const DATA_GOV_BASE = "https://data.gov.in/api/datastore/resource.json";
const API_KEY = process.env.DATA_GOV_IN_API_KEY || "";

// Known resource IDs for government scheme datasets on data.gov.in
const KNOWN_RESOURCES = [
  { resourceId: "6176ee09-3d56-4a3b-8115-21841ddd5b43", name: "Central Government Schemes" },
  { resourceId: "9115b89c-b661-4d4e-be6b-f5b4c4c3318e", name: "Welfare Schemes for SC/ST" },
  { resourceId: "3e31c9fd-0e65-4a4f-8b12-3cfeb90a9e7d", name: "Agriculture Schemes" },
  { resourceId: "7b2d1f84-8e56-4c5a-b6c2-9e4f8d1a3c7e", name: "Health Schemes" },
];

class DataGovCollector extends BaseCollector {
  constructor() {
    super("DataGovCollector", "data-gov-in");
  }

  async collect() {
    if (!API_KEY || API_KEY === "your_data_gov_in_api_key_here") {
      this.log("⚠️  DATA_GOV_IN_API_KEY not configured — skipping data.gov.in collection.");
      return [];
    }

    this.log("Starting collection from data.gov.in API...");
    const allSchemes = [];

    for (const resource of KNOWN_RESOURCES) {
      try {
        const schemes = await this.fetchResource(resource.resourceId, resource.name);
        allSchemes.push(...schemes);
        this.log(`  ✓ ${resource.name}: ${schemes.length} schemes`);
      } catch (err) {
        this.logError(`Failed to fetch ${resource.name}: ${err.message}`);
      }
    }

    this.log(`Total collected: ${allSchemes.length} schemes`);
    return allSchemes;
  }

  async fetchResource(resourceId, resourceName) {
    const url = `${DATA_GOV_BASE}?resource_id=${resourceId}&api-key=${API_KEY}&limit=100&format=json`;
    const data = await this.fetchJson(url);

    if (!data || !data.records || !Array.isArray(data.records)) {
      this.log(`No records found for ${resourceName}`);
      return [];
    }

    return data.records
      .map((rec) => this.parseDataGovRecord(rec))
      .filter((s) => s && s.name && s.name.length > 3);
  }

  parseDataGovRecord(rec) {
    const name =
      rec["scheme_name"] || rec["Scheme Name"] || rec["name"] || rec["Title"] || rec["title"] || "";
    const ministry =
      rec["ministry"] || rec["Ministry"] || rec["department"] || rec["Department"] || rec["Ministry/Department"] || "";
    const description =
      rec["description"] || rec["Description"] || rec["objective"] || rec["Objective"] || rec["details"] || "";
    const eligibility =
      rec["eligibility"] || rec["Eligibility"] || rec["eligibility_criteria"] || rec["Eligibility Criteria"] || "";
    const benefits =
      rec["benefits"] || rec["Benefits"] || rec["assistance"] || rec["Assistance"] || "";
    const documents =
      rec["documents"] || rec["Documents"] || rec["required_documents"] || "";
    const url =
      rec["url"] || rec["URL"] || rec["website"] || rec["Website"] || rec["official_url"] || "";

    if (!name) return null;

    return this.normalize({
      name,
      ministry,
      description,
      eligibility_text: eligibility,
      benefits_text: benefits,
      required_documents: documents ? [documents] : [],
      official_url: url,
      source: "data.gov.in",
    });
  }
}

module.exports = DataGovCollector;
