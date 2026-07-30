"""
Agriculture Department Scraper (agri.tn.gov.in)
Covers: crop insurance, equipment subsidy, Kuruvai package, seed distribution, etc.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES
from utils.normalizer import extract_amount


class AgricultureScraper(BaseScraper):

    BASE_URL    = SOURCES["agriculture"]["base_url"]
    SCHEMES_URL = SOURCES["agriculture"]["schemes_url"]

    SUBPAGES = ["/en/schemes", "/en/programmes", "/schemes", "/en/farmer-welfare"]

    def __init__(self):
        super().__init__("AgricultureDept", "tn_agri")

    def scrape(self) -> list[dict]:
        schemes = []
        seen = set()

        for sub in self.SUBPAGES:
            soup = self.get_soup(f"{self.BASE_URL}{sub}")
            if not soup:
                continue
            found = self._extract(soup)
            for s in found:
                k = s["name"].lower().strip()
                if k not in seen:
                    seen.add(k)
                    schemes.append(s)
            if schemes:
                break

        if not schemes:
            self.logger.warning("Live site unreachable — using curated fallback")
            schemes = self._fallback()

        return schemes

    def _extract(self, soup) -> list[dict]:
        results = []
        items = soup.select(".scheme, .programme, .welfare, li.scheme-item")
        if not items:
            content = soup.select_one("main, .content-area, #content")
            items = content.find_all(["h2", "h3", "h4"]) if content else []

        for item in items:
            name = self.text_from(item.select_one("h2,h3,h4,a,.title") or item)
            if not name or len(name) < 5:
                continue
            link = item.find("a")
            url  = self.absolute_url(self.BASE_URL, link["href"]) if link and link.get("href") else self.BASE_URL
            results.append({
                "name": name,
                "description": self.text_from(item.select_one("p,.description")),
                "ministry": "Agriculture Department, Government of Tamil Nadu",
                "official_url": url,
                "sector": "Agriculture",
                "helpline": "1800-425-1551",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "Uzhavar Pathukappu Thittam (Crop Insurance)",
                "description": "Crop insurance for Tamil Nadu farmers against losses due to natural calamities, pests, and disease.",
                "ministry": "Agriculture Department, Tamil Nadu",
                "benefits_text": "Compensation for crop loss. Premium subsidy by TN Government.",
                "benefits_amount": "Varies by crop and loss extent",
                "eligibility_text": "Tamil Nadu farmers with valid land records growing notified crops.",
                "required_documents": ["Aadhaar Card", "Farmer ID/Pattadar Passbook", "Land Records (Chitta/Adangal)", "Bank Passbook", "Crop Sowing Certificate"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://agritech.tnau.ac.in",
                "helpline": "1800-425-1551",
                "sector": "Agriculture",
            },
            {
                "name": "Agricultural Equipment Subsidy Scheme",
                "description": "Subsidy on modern agricultural equipment purchase for Tamil Nadu farmers.",
                "ministry": "Agriculture Department, Tamil Nadu",
                "benefits_text": "25–50% subsidy on approved agricultural equipment. Additional subsidy for SC/ST farmers.",
                "benefits_amount": "25–50% subsidy",
                "eligibility_text": "Tamil Nadu farmers with land records. Priority to SC/ST, small and marginal farmers.",
                "required_documents": ["Aadhaar Card", "Land Records", "Bank Passbook", "Community Certificate", "Equipment Quotation"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://agritech.tnau.ac.in",
                "helpline": "1800-425-1551",
                "sector": "Agriculture",
            },
            {
                "name": "Special Kuruvai Cultivation Package",
                "description": "Support package for Kuruvai paddy cultivation in Cauvery delta districts.",
                "ministry": "Agriculture Department, Tamil Nadu",
                "benefits_text": "Free seeds, fertilisers, pesticides, crop insurance, subsidised irrigation, direct financial support.",
                "benefits_amount": "Package worth ₹134.83 Crore distributed",
                "eligibility_text": "Paddy farmers in Cauvery delta districts (Thanjavur, Tiruvarur, Nagapattinam, Tiruchirappalli, Ariyalur, Perambalur, Cuddalore).",
                "required_documents": ["Aadhaar Card", "Farmer ID", "Land Records", "Bank Passbook"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://agritech.tnau.ac.in",
                "helpline": "1800-425-1551",
                "sector": "Agriculture",
            },
            {
                "name": "Micro Irrigation Scheme",
                "description": "Government support for drip and sprinkler irrigation systems to conserve water and improve crop yield.",
                "ministry": "Agriculture Department, Tamil Nadu",
                "benefits_text": "Up to 90% subsidy on drip/sprinkler irrigation systems for SC/ST farmers; 75% for others.",
                "benefits_amount": "75–90% subsidy on irrigation system",
                "eligibility_text": "Tamil Nadu farmers with agricultural land. Priority to small and marginal farmers.",
                "required_documents": ["Aadhaar Card", "Land Records", "Bank Passbook", "Community Certificate"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://agritech.tnau.ac.in",
                "helpline": "1800-425-1551",
                "sector": "Agriculture",
            },
            {
                "name": "Free Seed Distribution Scheme",
                "description": "Distribution of high-quality certified seeds at subsidised or free of cost to Tamil Nadu farmers for Kharif and Rabi seasons.",
                "ministry": "Agriculture Department, Tamil Nadu",
                "benefits_text": "Free or heavily subsidised certified seeds for paddy, pulses, oilseeds, and vegetables.",
                "benefits_amount": "Free or subsidised seeds",
                "eligibility_text": "All Tamil Nadu farmers, priority to small and marginal farmers and SC/ST communities.",
                "required_documents": ["Aadhaar Card", "Farmer ID or Land Records"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://agritech.tnau.ac.in",
                "helpline": "1800-425-1551",
                "sector": "Agriculture",
            },
        ]


if __name__ == "__main__":
    scraper = AgricultureScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from Agriculture Department")
