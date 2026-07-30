"""
Tamil Nadu e-Governance Agency (TNeGA) Scraper (tnega.tn.gov.in)
Collects digital citizen services, APIs, and government platform information.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES


class TNEGAScraper(BaseScraper):

    BASE_URL = SOURCES["tnega"]["base_url"]
    SUBPAGES = ["/en/services", "/services", "/en/citizen-services", "/citizen-services"]

    def __init__(self):
        super().__init__("TNeGA", "tn_nega")

    def scrape(self) -> list[dict]:
        schemes = []
        seen = set()

        for sub in self.SUBPAGES:
            soup = self.get_soup(f"{self.BASE_URL}{sub}")
            if not soup:
                continue
            for s in self._extract(soup):
                k = s["name"].lower().strip()
                if k not in seen:
                    seen.add(k)
                    schemes.append(s)
            if schemes:
                break

        if not schemes:
            schemes = self._fallback()

        return schemes

    def _extract(self, soup) -> list[dict]:
        results = []
        items = soup.select(".service-item, .service-card, li.service, article")
        if not items:
            content = soup.select_one("main, .content-area")
            items = content.find_all(["h2", "h3"]) if content else []
        for item in items:
            name = self.text_from(item.select_one("h2,h3,h4,a") or item)
            if not name or len(name) < 5:
                continue
            link = item.find("a")
            url  = self.absolute_url(self.BASE_URL, link["href"]) if link and link.get("href") else self.BASE_URL
            results.append({
                "name":        f"[TNeGA] {name}",
                "description": self.text_from(item.select_one("p,.description")),
                "ministry":    "Tamil Nadu e-Governance Agency (TNeGA)",
                "official_url": url,
                "sector":      "General",
                "category":    "Digital Service",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "Tamil Nadu One Portal (e-Sevai)",
                "description": "Integrated citizen service delivery portal for accessing 1000+ Tamil Nadu government services online.",
                "ministry": "Tamil Nadu e-Governance Agency (TNeGA)",
                "benefits_text": "Access 1000+ government services online — certificates, applications, payments, and more.",
                "benefits_amount": "Online service access",
                "eligibility_text": "All Tamil Nadu citizens with Aadhaar card.",
                "required_documents": ["Aadhaar Card"],
                "official_url": "https://www.tnesevai.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "1800-425-1100",
                "sector": "General",
                "category": "Digital Service",
            },
            {
                "name": "Community Certificate (Online)",
                "description": "Apply online for Community Certificate (BC/MBC/SC/ST) through TN e-Sevai portal — no need to visit office.",
                "ministry": "Revenue Department / TNeGA",
                "benefits_text": "Digitally signed Community Certificate delivered within 3 working days.",
                "benefits_amount": "Online certificate",
                "eligibility_text": "Tamil Nadu citizens from BC/MBC/SC/ST communities.",
                "required_documents": ["Aadhaar Card", "Ration Card", "Self-Declaration"],
                "official_url": "https://www.tnesevai.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in/citizen/services/community-certificate",
                "helpline": "1800-425-1100",
                "sector": "General",
                "category": "Digital Service",
            },
            {
                "name": "Income Certificate (Online)",
                "description": "Apply online for Income Certificate through Tamil Nadu e-Sevai — required for many welfare scheme applications.",
                "ministry": "Revenue Department / TNeGA",
                "benefits_text": "Digitally signed Income Certificate — required for welfare scheme applications.",
                "benefits_amount": "Online certificate",
                "eligibility_text": "All Tamil Nadu citizens.",
                "required_documents": ["Aadhaar Card", "Ration Card", "Salary Slip or Self-Declaration"],
                "official_url": "https://www.tnesevai.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "1800-425-1100",
                "sector": "General",
                "category": "Digital Service",
            },
        ]


if __name__ == "__main__":
    scraper = TNEGAScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} services from TNeGA")
