"""
Tamil Nadu Rights Project Scraper (rights.tn.gov.in)
Covers: Social Registry Enrollment (SRE), specialized rehabilitation support services.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES
from utils.normalizer import extract_amount


class TNRightsScraper(BaseScraper):

    BASE_URL    = SOURCES["tn_rights"]["base_url"]
    SCHEMES_URL = SOURCES["tn_rights"]["schemes_url"]

    SUBPAGES = ["/", "/services", "/en/services"]

    def __init__(self):
        super().__init__("TNRights", "tn_rights")

    def scrape(self) -> list[dict]:
        schemes = []
        seen = set()

        for sub in self.SUBPAGES:
            url = f"{self.BASE_URL}{sub}" if not sub.startswith("http") else sub
            soup = self.get_soup(url)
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
        items = soup.select(".scheme, .service, .programme, li.service-item, .card")
        if not items:
            content = soup.select_one("main, .content-area, #content, #app")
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
                "ministry": "Commissionerate for Welfare of the Differently Abled, Government of Tamil Nadu",
                "official_url": url,
                "sector": "Social Security",
                "helpline": "1800-425-0111",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "TN-RIGHTS Social Registry Enrollment (SRE)",
                "description": "A comprehensive census-like enrollment registry under the Tamil Nadu Rights Project to register persons with disabilities (PwDs) in order to map their medical, therapeutic, educational, and livelihood needs and automate welfare delivery.",
                "ministry": "Commissionerate for Welfare of the Differently Abled, Tamil Nadu",
                "benefits_text": "Complete profiling of needs, automated scheme matching, and direct linkage to rehabilitation services at block-level One-Stop Centres (OSCs).",
                "benefits_amount": "Free registration & needs mapping",
                "eligibility_text": "All residents of Tamil Nadu with any of the 21 recognized categories of disability, possessing a disability certificate or UDID card.",
                "required_documents": ["Aadhaar Card", "Disability Certificate / UDID Card", "Ration Card / Proof of Residence", "Bank Passbook", "Passport size photograph"],
                "official_url": "https://rights.tn.gov.in",
                "application_url": "https://rights.tn.gov.in",
                "helpline": "1800-425-0111",
                "sector": "Social Security",
            },
            {
                "name": "TN-RIGHTS Specialized Therapy and Rehabilitation Support",
                "description": "Access to specialized physical therapy, occupational therapy, speech therapy, and clinical psychological assessment services at block-level One-Stop Centres (OSCs) set up under the World Bank-assisted TN Rights Project.",
                "ministry": "Commissionerate for Welfare of the Differently Abled, Tamil Nadu",
                "benefits_text": "Free professional clinical therapy, regular therapeutic sessions, provision of tailored orthotics, and assistive devices.",
                "benefits_amount": "Free therapy and clinical rehabilitation support",
                "eligibility_text": "Persons with disabilities, specifically infants, children, and adults with cognitive, motor, sensory, or multiple disabilities, residing in Tamil Nadu.",
                "required_documents": ["Aadhaar Card", "UDID Card / Disability Certificate", "Doctor Referral or Medical Records", "Guardian Aadhaar Card (for minors)"],
                "official_url": "https://rights.tn.gov.in",
                "application_url": "https://rights.tn.gov.in",
                "helpline": "1800-425-0111",
                "sector": "Social Security",
            },
        ]


if __name__ == "__main__":
    scraper = TNRightsScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from TN Rights Project")
