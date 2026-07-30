"""
Health Department Scraper (tnhealth.tn.gov.in)
Covers: CMCHIS, Makkalai Thedi Maruthuvam, Dr. Muthulakshmi Maternity Scheme, etc.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES


class HealthScraper(BaseScraper):

    BASE_URL    = SOURCES["health"]["base_url"]
    SCHEMES_URL = SOURCES["health"]["schemes_url"]
    SUBPAGES    = ["/en/scheme", "/en/schemes", "/scheme", "/health-schemes"]

    def __init__(self):
        super().__init__("HealthDept", "tn_health")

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
        items = soup.select(".scheme, .health-scheme, li.programme, article")
        if not items:
            content = soup.select_one("main, .content-area, #content")
            items = content.find_all(["h2", "h3"]) if content else []

        for item in items:
            name = self.text_from(item.select_one("h2,h3,h4,a") or item)
            if not name or len(name) < 5:
                continue
            link = item.find("a")
            url  = self.absolute_url(self.BASE_URL, link["href"]) if link and link.get("href") else self.BASE_URL
            results.append({
                "name":        name,
                "description": self.text_from(item.select_one("p,.description")),
                "ministry":    "Department of Health & Family Welfare, Tamil Nadu",
                "official_url": url,
                "sector":      "Health",
                "helpline":    "104",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "Chief Minister's Comprehensive Health Insurance Scheme (CMCHIS)",
                "description": "Free health insurance of ₹5 lakh per year for low-income Tamil Nadu families, covering 1,027+ procedures at empanelled hospitals.",
                "ministry": "Department of Health & Family Welfare, Tamil Nadu",
                "benefits_text": "₹5 lakh health cover per family per year. Cashless treatment at 1,000+ hospitals.",
                "benefits_amount": "₹5 lakh/year",
                "eligibility_text": "Annual family income below ₹72,000. Ration card holders. Tamil Nadu residents.",
                "required_documents": ["Aadhaar Card", "Ration Card", "Income Certificate", "CMCHIS Application Form"],
                "official_url": "https://www.cmchistn.com",
                "application_url": "https://www.cmchistn.com",
                "helpline": "044-28592828",
                "sector": "Health",
            },
            {
                "name": "Makkalai Thedi Maruthuvam",
                "description": "Doorstep healthcare delivery programme where health workers visit homes to provide free medical care, medicines, and diagnostics.",
                "ministry": "Department of Health & Family Welfare, Tamil Nadu",
                "benefits_text": "Free home visits, medicines, diagnostics, health check-up, referral to hospitals.",
                "benefits_amount": "Free healthcare at doorstep",
                "eligibility_text": "All Tamil Nadu citizens, especially elderly and differently abled who cannot travel.",
                "required_documents": ["Aadhaar Card"],
                "official_url": "https://www.tnhealth.tn.gov.in",
                "application_url": "https://www.tnhealth.tn.gov.in",
                "helpline": "104",
                "sector": "Health",
            },
            {
                "name": "Dr. Muthulakshmi Reddy Maternity Benefit Scheme",
                "description": "Financial assistance of ₹18,000 in installments to pregnant women for antenatal care, delivery, and postnatal care at government hospitals.",
                "ministry": "Department of Health & Family Welfare, Tamil Nadu",
                "benefits_text": "₹18,000 total in multiple installments during pregnancy and post-delivery.",
                "benefits_amount": "₹18,000 (total)",
                "eligibility_text": "Pregnant women registering at government hospitals, Tamil Nadu residents, low-income families.",
                "required_documents": ["Aadhaar Card", "Pregnancy Registration Card", "Bank Passbook", "Income Certificate"],
                "official_url": "https://www.tnhealth.tn.gov.in",
                "application_url": "https://www.tnhealth.tn.gov.in",
                "helpline": "104",
                "sector": "Health",
            },
            {
                "name": "Amma Baby Care Kit Scheme",
                "description": "Free baby care kit provided to mothers delivering at Tamil Nadu government hospitals, containing essential items for newborn care.",
                "ministry": "Department of Health & Family Welfare, Tamil Nadu",
                "benefits_text": "Baby care kit with clothes, blankets, toiletries, and feeding items (~₹1,000 value).",
                "benefits_amount": "Free baby care kit",
                "eligibility_text": "Mothers delivering at any Tamil Nadu government hospital.",
                "required_documents": ["Aadhaar Card", "Hospital Delivery Certificate"],
                "official_url": "https://www.tnhealth.tn.gov.in",
                "application_url": "https://www.tnhealth.tn.gov.in",
                "helpline": "104",
                "sector": "Women & Child",
            },
        ]


if __name__ == "__main__":
    scraper = HealthScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from Health Department")
