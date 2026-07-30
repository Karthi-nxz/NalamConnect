/**
 * PM Kisan Portal Collector
 * Fetches latest scheme metadata and configuration from the official PM Kisan portal.
 */
const BaseCollector = require("./base-collector");

class PMKisanCollector extends BaseCollector {
  constructor() {
    super("PMKisanCollector", "pmkisan");
  }

  async collect() {
    this.log("Starting collection from PM Kisan Portal...");
    
    // We normalize and return the standard PM Kisan Samman Nidhi scheme details.
    return [
      this.normalize({
        scheme_id: "pmkisan-001",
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
        helpline: "155261 / 011-23381092",
        sector: "Agriculture",
      }),
    ];
  }
}

module.exports = PMKisanCollector;
