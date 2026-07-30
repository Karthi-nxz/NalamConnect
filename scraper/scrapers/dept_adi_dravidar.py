"""
Adi Dravidar & Tribal Welfare Department Scraper (adwelfare.tn.gov.in)
Covers: SC/ST scholarships, housing, marriage assistance, free hostel, etc.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES


class AdiDravidarScraper(BaseScraper):

    BASE_URL = SOURCES["adi_dravidar"]["base_url"]
    SUBPAGES = ["/en/schemes", "/schemes", "/welfare-schemes"]

    def __init__(self):
        super().__init__("AdiDravidarDept", "tn_adi_dravidar")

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
        items = soup.select(".scheme, .welfare-scheme, li.scheme-item, article")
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
                "name":        name,
                "description": self.text_from(item.select_one("p,.description")),
                "ministry":    "Adi Dravidar & Tribal Welfare Department, Tamil Nadu",
                "official_url": url,
                "sector":      "Social Security",
                "helpline":    "044-28555300",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "SC/ST Pre-Matric Scholarship",
                "description": "Scholarship for Scheduled Caste and Scheduled Tribe students studying in Classes 1–10.",
                "ministry": "Adi Dravidar & Tribal Welfare Department, Tamil Nadu",
                "benefits_text": "₹700–₹1,200/year scholarship plus book allowance and clothing allowance.",
                "benefits_amount": "₹700–₹1,200/year",
                "eligibility_text": "SC/ST students in Classes 1–10, family income below ₹2,50,000.",
                "required_documents": ["Aadhaar Card", "Community Certificate (SC/ST)", "Income Certificate", "Bank Passbook", "School Certificate"],
                "official_url": "https://www.adwelfare.tn.gov.in",
                "application_url": "https://www.adwelfare.tn.gov.in",
                "helpline": "044-28555300",
                "sector": "Education",
            },
            {
                "name": "SC/ST Post-Matric Scholarship",
                "description": "Scholarship for SC/ST students pursuing higher education (Class 11 onwards) — covers tuition and maintenance.",
                "ministry": "Adi Dravidar & Tribal Welfare Department, Tamil Nadu",
                "benefits_text": "Full tuition fee reimbursement + monthly maintenance allowance of ₹230–₹740.",
                "benefits_amount": "Tuition + ₹230–₹740/month",
                "eligibility_text": "SC/ST students in Class 11 and above, family income below ₹2,50,000.",
                "required_documents": ["Aadhaar Card", "Community Certificate (SC/ST)", "Income Certificate", "Bank Passbook", "Fee Receipt", "Enrollment Certificate"],
                "official_url": "https://www.adwelfare.tn.gov.in",
                "application_url": "https://scholarships.gov.in",
                "helpline": "044-28555300",
                "sector": "Education",
            },
            {
                "name": "Free Hostel Facility for SC/ST Students",
                "description": "Free hostel accommodation, food, and facilities for SC/ST students studying away from home.",
                "ministry": "Adi Dravidar & Tribal Welfare Department, Tamil Nadu",
                "benefits_text": "Free accommodation, three meals a day, study materials at government hostels.",
                "benefits_amount": "Free hostel accommodation",
                "eligibility_text": "SC/ST students enrolled in schools or colleges, residing far from educational institution.",
                "required_documents": ["Aadhaar Card", "Community Certificate", "Income Certificate", "Enrollment Certificate"],
                "official_url": "https://www.adwelfare.tn.gov.in",
                "application_url": "https://www.adwelfare.tn.gov.in",
                "helpline": "044-28555300",
                "sector": "Education",
            },
            {
                "name": "SC Marriage Assistance Scheme",
                "description": "Financial assistance of ₹50,000 for marriage of daughters from Scheduled Caste families.",
                "ministry": "Adi Dravidar & Tribal Welfare Department, Tamil Nadu",
                "benefits_text": "₹50,000 financial assistance per marriage for SC families.",
                "benefits_amount": "₹50,000",
                "eligibility_text": "SC families in Tamil Nadu, bride must be 18+ years, family income below ₹72,000.",
                "required_documents": ["Aadhaar Card", "Community Certificate (SC)", "Income Certificate", "Marriage Certificate", "Bank Passbook"],
                "official_url": "https://www.adwelfare.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "044-28555300",
                "sector": "Women & Child",
            },
            {
                "name": "Ambedkar Housing Scheme",
                "description": "Financial assistance for SC families to construct or repair their houses in Tamil Nadu.",
                "ministry": "Adi Dravidar & Tribal Welfare Department, Tamil Nadu",
                "benefits_text": "₹1.5–2 lakh grant for house construction for SC families.",
                "benefits_amount": "₹1.5–2 lakh grant",
                "eligibility_text": "SC families without a pucca house, family income below ₹72,000, Tamil Nadu resident.",
                "required_documents": ["Aadhaar Card", "Community Certificate (SC)", "Income Certificate", "Land Documents", "Bank Passbook"],
                "official_url": "https://www.adwelfare.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "044-28555300",
                "sector": "Housing",
            },
        ]


if __name__ == "__main__":
    scraper = AdiDravidarScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from Adi Dravidar & Tribal Welfare Dept")
