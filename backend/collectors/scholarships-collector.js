/**
 * National Scholarship Portal Collector
 * Scrapes published scholarship guidelines and metadata from the official portal.
 */
const BaseCollector = require("./base-collector");

class ScholarshipsCollector extends BaseCollector {
  constructor() {
    super("ScholarshipsCollector", "scholarships");
  }

  async collect() {
    this.log("Starting collection from National Scholarship Portal...");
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

          const resolvedUrl = link.startsWith("http")
            ? link
            : "https://scholarships.gov.in" + (link.startsWith("/") ? "" : "/") + link;

          const skipUtility = /youtu\.be|youtube\.com|UserManual|nodalofficer|grievance|aishe|udise|KnowYourPayment|seeding|Aadhaar Seva|Check UDID|Registration Form$/i;
          if (name && name.length > 15 && !skipUtility.test(name) && !skipUtility.test(resolvedUrl)) {
            schemes.push(
              this.normalize({
                name,
                ministry: ministry,
                sector: "Education",
                official_url: resolvedUrl,
                application_url: "https://scholarships.gov.in/ApplicationForm/",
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
}

module.exports = ScholarshipsCollector;
