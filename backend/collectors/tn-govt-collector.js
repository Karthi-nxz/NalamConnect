/**
 * TN Government Collector
 * Reads JSON output from Python scrapers (scraper/output/*.json)
 * and maps them to the standard NalamConnect scheme format.
 * Falls back to curated TN scheme data if no scraper output is available.
 */
const BaseCollector = require("./base-collector");
const path = require("path");
const fs   = require("fs");
const { updateSourceStatus } = require("../db/database");

// Path to Python scraper output directory
const SCRAPER_OUTPUT_DIR = process.env.SCRAPER_OUTPUT_DIR
  || path.join(__dirname, "../../scraper/output");

class TNGovtCollector extends BaseCollector {
  constructor() {
    super("TNGovtCollector", "tn_govt");
  }

  async collect() {
    this.log("Reading Tamil Nadu scheme data from scraper output...");
    const allSchemes = [];
    const seen = new Set();

    // ── Read all JSON files from scraper output directory ────────────────────
    if (fs.existsSync(SCRAPER_OUTPUT_DIR)) {
      const files = fs.readdirSync(SCRAPER_OUTPUT_DIR).filter((f) => f.endsWith(".json") && f !== "merged.json");
      this.log(`Found ${files.length} scraper output file(s) in ${SCRAPER_OUTPUT_DIR}`);

      for (const file of files) {
        try {
          const content = fs.readFileSync(path.join(SCRAPER_OUTPUT_DIR, file), "utf8");
          const data    = JSON.parse(content);
          const schemes = data.schemes || [];
          let sourceAddedCount = 0;

          for (const scheme of schemes) {
            const normalized = this.normalizeTNScheme(scheme);
            if (normalized && !seen.has(normalized.scheme_id)) {
              seen.add(normalized.scheme_id);
              allSchemes.push(normalized);
              sourceAddedCount++;
            }
          }
          this.log(`  ${file}: ${schemes.length} schemes loaded`);

          // Update status and count for this specific source in database
          const targetSourceId = data.source_id || file.replace(".json", "");
          if (targetSourceId) {
            updateSourceStatus(targetSourceId, "ok", schemes.length, null);
          }
        } catch (err) {
          this.logError(`Failed to read ${file}: ${err.message}`);
        }
      }
    } else {
      this.log(`Scraper output dir not found (${SCRAPER_OUTPUT_DIR}) — using curated fallback`);
    }

    // ── Fallback to curated data if no scraper output ────────────────────────
    if (allSchemes.length === 0) {
      this.log("No scraper output found — loading curated TN scheme data");
      const curated = await this.loadCuratedSchemes();
      allSchemes.push(...curated);
    }

    this.log(`Total TN schemes collected: ${allSchemes.length}`);
    return allSchemes;
  }

  /**
   * Normalize a Python scraper output scheme to the NalamConnect DB format.
   */
  normalizeTNScheme(raw) {
    const name = this.cleanText(raw.name || "");
    if (!name || name.length < 4) return null;

    return {
      scheme_id:             raw.scheme_id || this.generateId(name),
      name,
      name_hindi:            raw.name_hindi || raw.name_tamil || null,
      ministry:              this.cleanText(raw.ministry || raw.department || "Government of Tamil Nadu"),
      department:            raw.department || null,
      category:              raw.category   || "Welfare",
      sector:                raw.sector     || this.inferSector(raw),
      description:           this.cleanText(raw.description || ""),
      description_simple:    this.cleanText(raw.description_simple || ""),
      eligibility_text:      this.cleanText(raw.eligibility_text || raw.eligibility || ""),
      eligibility_structured:raw.eligibility_structured || "{}",
      benefits_text:         this.cleanText(raw.benefits_text || raw.benefits || ""),
      benefits_amount:       raw.benefits_amount || null,
      required_documents:    this.normalizeDocuments(raw.required_documents || []),
      application_process:   this.cleanText(raw.application_process || ""),
      official_url:          this.validateUrl(raw.official_url || ""),
      application_url:       this.validateUrl(raw.application_url || ""),
      helpline:              raw.helpline || null,
      source_portal:         raw.source_portal || this.sourceId,
      is_active:             1,
    };
  }

  /**
   * Curated TN scheme data — used when Python scrapers haven't run yet.
   */
  async loadCuratedSchemes() {
    const seedPath = path.join(__dirname, "../db/seed.js");
    // Return a compact list of TN schemes to supplement the DB seed
    return [
      {
        scheme_id: "tn-chief-minister-solar-001",
        name: "Chief Minister Solar Powered Green House Scheme",
        ministry: "Tamil Nadu Housing Board",
        department: "Tamil Nadu Housing Board",
        category: "Housing",
        sector: "Housing",
        description: "Solar-powered green houses with basic amenities for low-income families in Tamil Nadu.",
        eligibility_text: "Low-income families in Tamil Nadu without a pucca house. Priority to SC/ST and BPL families.",
        benefits_text: "Solar-powered pucca house with basic amenities at subsidised rate.",
        benefits_amount: "Subsidised solar house",
        required_documents: JSON.stringify(["Aadhaar Card", "Income Certificate", "Community Certificate", "No House Certificate"]),
        official_url: "https://www.tnhb.tn.gov.in",
        helpline: "044-28520218",
        source_portal: "tn_govt",
        is_active: 1,
      },
      {
        scheme_id: "tn-labour-welfare-001",
        name: "Tamil Nadu Construction Workers Welfare Scheme",
        ministry: "Labour Welfare Department, Tamil Nadu",
        department: "Labour Welfare Department",
        category: "Welfare",
        sector: "Employment",
        description: "Welfare benefits for registered construction workers in Tamil Nadu including accident insurance, education assistance for children, and medical support.",
        eligibility_text: "Registered construction workers in Tamil Nadu under the Building & Other Construction Workers Act.",
        benefits_text: "Accident insurance, education assistance for children, maternity benefit, medical assistance, pension.",
        benefits_amount: "Varies by benefit type",
        required_documents: JSON.stringify(["Aadhaar Card", "Registration Certificate (TNBOCWWB)", "Bank Passbook"]),
        official_url: "https://www.tnlabour.in",
        helpline: "044-28592300",
        source_portal: "tn_govt",
        is_active: 1,
      },
      {
        scheme_id: "tn-msme-startup-001",
        name: "Tamil Nadu Startup and Innovation Support Scheme",
        ministry: "MSME Department, Tamil Nadu",
        department: "MSME Department",
        category: "Entrepreneurship",
        sector: "Employment",
        description: "Financial and technical support for startups and innovative enterprises in Tamil Nadu.",
        eligibility_text: "Tamil Nadu entrepreneurs and startups registered in the state. Age 18–45 years.",
        benefits_text: "Seed funding, mentorship, coworking space access, market linkage support.",
        benefits_amount: "Varies (up to ₹25 lakh seed grant for qualifying startups)",
        required_documents: JSON.stringify(["Aadhaar Card", "Business Registration", "Business Plan", "Bank Account"]),
        official_url: "https://www.tansim.com",
        helpline: "044-22250118",
        source_portal: "tn_govt",
        is_active: 1,
      },
      {
        scheme_id: "tn-fisheries-welfare-001",
        name: "Fishermen Welfare Scheme",
        ministry: "Fisheries Department, Tamil Nadu",
        department: "Fisheries Department",
        category: "Welfare",
        sector: "Agriculture",
        description: "Comprehensive welfare package for fishermen in Tamil Nadu including accident insurance, housing, and equipment subsidies.",
        eligibility_text: "Registered fishermen with valid fishing licence, Tamil Nadu coastal districts.",
        benefits_text: "Accident insurance ₹5 lakh, housing support, net and boat subsidies, children's education assistance.",
        benefits_amount: "₹5 lakh accident insurance + subsidies",
        required_documents: JSON.stringify(["Aadhaar Card", "Fisher Identity Card", "Fishing Licence", "Bank Passbook"]),
        official_url: "https://www.fisheries.tn.gov.in",
        helpline: "044-28524831",
        source_portal: "tn_govt",
        is_active: 1,
      },
    ];
  }
}

module.exports = TNGovtCollector;
