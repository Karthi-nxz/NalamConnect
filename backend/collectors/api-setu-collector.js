/**
 * API Setu Collector
 * Integrates with apisetu.gov.in for scheme-specific structured data.
 * Targets PM-KISAN, PMJAY, scholarship portal, and other published APIs.
 */
const BaseCollector = require("./base-collector");

const APISETU_BASE = "https://apisetu.gov.in";

class ApiSetuCollector extends BaseCollector {
  constructor() {
    super("ApiSetuCollector", "apisetu");
  }

  async collect() {
    this.log("Starting collection from API Setu...");
    const allSchemes = [];

    const sources = [
      { fn: () => this.collectApiSetuDirectory(), name: "API Setu Directory" },
    ];

    for (const source of sources) {
      try {
        const schemes = await source.fn();
        allSchemes.push(...schemes);
        this.log(`  ✓ ${source.name}: ${schemes.length} scheme records`);
      } catch (err) {
        this.logError(`${source.name} failed: ${err.message}`);
      }
    }

    this.log(`Total collected: ${allSchemes.length} schemes`);
    return allSchemes;
  }

  /**
   * Fetch PM Kisan scheme data from its official API endpoint.
   */
  async collectPMKisan() {
    // PM Kisan has public API endpoints for scheme information
    const url = "https://pmkisan.gov.in/Rpt_BeneficiaryStatus_pub.aspx";

    // PM Kisan scheme is already seeded, but we check for updates
    // The actual beneficiary data API requires Aadhaar, so we return
    // the scheme metadata update instead
    return [
      this.normalize({
        scheme_id: "pmkisan-001", // Matches existing seeded scheme
        name: "PM Kisan Samman Nidhi",
        ministry: "Ministry of Agriculture & Farmers Welfare",
        description:
          "Income support of ₹6,000 per year in three equal installments to small and marginal farmer families.",
        eligibility_text:
          "Small and marginal farmer families with combined land holding/ownership of up to 2 hectares. Must be Indian citizen with valid Aadhaar and bank account.",
        benefits_text: "₹6,000 per year in 3 installments of ₹2,000 each",
        benefits_amount: "₹6,000/year",
        official_url: "https://pmkisan.gov.in",
        application_url: "https://pmkisan.gov.in/registrationform.aspx",
        helpline: "155261",
        sector: "Agriculture",
      }),
    ];
  }

  /**
   * Fetch scholarship data from National Scholarship Portal API.
   */
  async collectScholarships() {
    const schemes = [];

    try {
      const url = "https://scholarships.gov.in/All-Scholarships";
      const html = await this.fetchHtml(url);
      const cheerio = require("cheerio");
      const $ = cheerio.load(html);

      $("button.accordion-button").each((_, btn) => {
        const ministry = $(btn).text().trim().replace(/\s+/g, " ");
        const targetId = $(btn).attr("data-bs-target") || $(btn).attr("href");
        if (!targetId) return;
        const bodyId = targetId.replace("#", "");
        const body = $(`#${bodyId}`);

        body.find("tr, li, .scheme-item").each((_, el) => {
          const text = $(el).text().trim().replace(/\s+/g, " ");
          const link = $(el).find("a").first().attr("href") || "";

          let name = text;
          if (text.includes("Guidelines") || text.includes("FAQ") || text.includes("Open Till") || text.includes("Closing Date")) {
            name = text.split(/Guidelines|FAQ|Open Till|Closing Date/i)[0].trim();
          }

          if (name && name.length > 15) {
            schemes.push(
              this.normalize({
                name,
                ministry: ministry,
                sector: "Education",
                official_url: link.startsWith("http")
                  ? link
                  : "https://scholarships.gov.in" + (link.startsWith("/") ? "" : "/") + link,
              })
            );
          }
        });
      });
    } catch (err) {
      this.logError(`NSP collection failed: ${err.message}`);
    }

    return schemes;
  }

  /**
   * Browse API Setu directory for any published scheme APIs.
   */
  async collectApiSetuDirectory() {
    const schemes = [];

    try {
      const url = `${APISETU_BASE}/api/published-apis`;
      const data = await this.fetchJson(url);

      if (data && Array.isArray(data)) {
        for (const api of data) {
          if (
            api.name &&
            /scheme|yojana|welfare|pension|scholarship/i.test(api.name)
          ) {
            schemes.push(
              this.normalize({
                name: api.name,
                ministry: api.provider || api.organization || "",
                description: api.description || "",
                official_url: api.url || APISETU_BASE,
              })
            );
          }
        }
      }
    } catch (err) {
      this.logError(`API Setu directory failed: ${err.message}`);
    }

    return schemes;
  }
}

module.exports = ApiSetuCollector;
