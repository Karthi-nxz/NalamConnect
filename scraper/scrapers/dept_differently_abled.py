"""
Welfare of Differently Abled Persons Department Scraper (scd.tn.gov.in)
Covers: Maintenance allowance, unemployment allowance, retrofitted scooters, marriage assistance.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES
from utils.normalizer import extract_amount


class DifferentlyAbledScraper(BaseScraper):

    BASE_URL    = SOURCES["differently_abled"]["base_url"]
    SCHEMES_URL = SOURCES["differently_abled"]["schemes_url"]

    SUBPAGES = ["/en/schemes", "/schemes", "/en/social-security-schemes"]

    def __init__(self):
        super().__init__("DifferentlyAbledDept", "differently_abled")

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
        items = soup.select(".scheme, .programme, .welfare, li.scheme-item, .card, .service-item")
        if not items:
            content = soup.select_one("main, .content-area, #content, .midcon")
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
                "ministry": "Welfare of Differently Abled Persons Department, Government of Tamil Nadu",
                "official_url": url,
                "sector": "Social Security",
                "helpline": "1800-425-0111",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "Maintenance Allowance Scheme for Differently Abled Persons",
                "description": "Monthly financial assistance provided to intellectually disabled, severely disabled, muscular dystrophy patients, and leprosy affected persons to support their daily living and medical needs.",
                "ministry": "Welfare of Differently Abled Persons Department, Tamil Nadu",
                "benefits_text": "Monthly maintenance allowance of ₹2,000 credited directly into the beneficiary's bank account.",
                "benefits_amount": "₹2,000/month",
                "eligibility_text": "Differently abled residents of Tamil Nadu with 40% or more disability (certified by government medical board). Family annual income must not exceed ₹72,000.",
                "required_documents": ["Aadhaar Card", "Disability Certificate / UDID Card", "Income Certificate", "Bank Passbook", "National Identity Card for PwD"],
                "official_url": "https://scd.tn.gov.in",
                "application_url": "https://scd.tn.gov.in",
                "helpline": "1800-425-0111",
                "sector": "Social Security",
            },
            {
                "name": "Unemployment Allowance Scheme for Differently Abled Youth",
                "description": "Monthly financial aid to educated, unemployed differently abled individuals registered with employment exchanges in Tamil Nadu.",
                "ministry": "Welfare of Differently Abled Persons Department, Tamil Nadu",
                "benefits_text": "Monthly assistance: ₹600 (under SSLC), ₹750 (HSC), and ₹1,000 (Graduates/Post-graduates) paid for up to 10 years.",
                "benefits_amount": "₹600 - ₹1,000/month",
                "eligibility_text": "Differently abled residents of Tamil Nadu who have been registered in any employment exchange in the state for at least 1 year and are currently unemployed.",
                "required_documents": ["Aadhaar Card", "Disability Certificate / UDID Card", "Employment Exchange Registration Card", "Income Certificate", "Educational Marksheets", "Bank Passbook"],
                "official_url": "https://scd.tn.gov.in",
                "application_url": "https://scd.tn.gov.in",
                "helpline": "1800-425-0111",
                "sector": "Social Security",
            },
            {
                "name": "Retrofitted Petrol Scooters Scheme for PwD",
                "description": "Provision of free retrofitted petrol scooters to differently abled students, employees, and self-employed individuals to enhance their mobility and livelihood opportunities.",
                "ministry": "Welfare of Differently Abled Persons Department, Tamil Nadu",
                "benefits_text": "Free petrol scooter with customized side-wheel attachments and training support.",
                "benefits_amount": "Free retrofitted petrol scooter",
                "eligibility_text": "Orthopaedically differently abled persons (affecting both legs) aged 18 to 45 who are either studying in recognized institutions or working, and hold a valid Learner's Licence (LLR).",
                "required_documents": ["Aadhaar Card", "Disability Certificate / UDID Card", "Student ID or Certificate of Employment", "Learner's Licence (LLR) / Driving Licence", "Bank Passbook", "Passport size photograph"],
                "official_url": "https://scd.tn.gov.in",
                "application_url": "https://scd.tn.gov.in",
                "helpline": "1800-425-0111",
                "sector": "Social Security",
            },
            {
                "name": "Marriage Assistance Scheme for Differently Abled Persons",
                "description": "Financial assistance and gold for making thali to encourage marriage involving differently abled persons and promote their integration into society.",
                "ministry": "Welfare of Differently Abled Persons Department, Tamil Nadu",
                "benefits_text": "Financial aid of ₹25,000 (non-graduates) or ₹50,000 (graduates/diploma holders) along with an 8-gram gold coin.",
                "benefits_amount": "₹25,000 - ₹50,000 + 8g Gold Coin",
                "eligibility_text": "Marriage between a differently abled person and a non-disabled person, or between two differently abled persons. Bride must be 18+ and groom must be 21+.",
                "required_documents": ["Aadhaar Card", "Disability Certificate / UDID Card", "Marriage Registration Certificate / Marriage Card", "Degree / Diploma Certificate (if applicable)", "Income Certificate", "Bank Passbook", "Joint Photograph of Couple"],
                "official_url": "https://scd.tn.gov.in",
                "application_url": "https://scd.tn.gov.in",
                "helpline": "1800-425-0111",
                "sector": "Social Security",
            },
        ]


if __name__ == "__main__":
    scraper = DifferentlyAbledScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from Differently Abled Welfare Dept")
