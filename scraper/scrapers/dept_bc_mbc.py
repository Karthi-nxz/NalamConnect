"""
BC, MBC & Minorities Welfare Department Scraper (bcmbcmw.tn.gov.in)
Covers: scholarships, hostel facilities, coaching centres, marriage assistance, etc.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES


class BCMBCScraper(BaseScraper):

    BASE_URL    = SOURCES["bc_mbc"]["base_url"]
    SUBPAGES    = ["/en/schemesandprogrammes", "/en/schemes", "/schemesandprogrammes", "/schemes"]

    def __init__(self):
        super().__init__("BCMBCDept", "tn_bcmbc")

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
        items = soup.select(".scheme, .welfare-scheme, li.scheme-item, article, .programme")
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
                "ministry":    "BC, MBC & Minorities Welfare Department, Tamil Nadu",
                "official_url": url,
                "sector":      "Social Security",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "BC/MBC Pre-Matric Scholarship",
                "description": "Scholarship for BC/MBC students studying in Classes 1–10 to prevent school dropout and encourage education.",
                "ministry": "BC, MBC & Minorities Welfare Department, Tamil Nadu",
                "benefits_text": "₹500–₹1,500/year scholarship for BC/MBC students",
                "benefits_amount": "₹500–₹1,500/year",
                "eligibility_text": "BC/MBC students in Classes 1–10, family annual income below ₹2,50,000.",
                "required_documents": ["Aadhaar Card", "Community Certificate", "Income Certificate", "Bank Passbook", "School Certificate"],
                "official_url": "https://www.bcmbcmw.tn.gov.in",
                "application_url": "https://www.bcmbcmw.tn.gov.in",
                "helpline": "044-28592300",
                "sector": "Education",
            },
            {
                "name": "BC/MBC Post-Matric Scholarship",
                "description": "Scholarship for BC/MBC students pursuing higher education (Class 11 and above) in Tamil Nadu government institutions.",
                "ministry": "BC, MBC & Minorities Welfare Department, Tamil Nadu",
                "benefits_text": "Tuition fee reimbursement + monthly maintenance allowance",
                "benefits_amount": "Varies (tuition + ₹150–₹740/month maintenance)",
                "eligibility_text": "BC/MBC students in Class 11 and above, family income below ₹1,00,000/year.",
                "required_documents": ["Aadhaar Card", "Community Certificate", "Income Certificate", "Bank Passbook", "Fee Receipt", "Enrollment Certificate"],
                "official_url": "https://www.bcmbcmw.tn.gov.in",
                "application_url": "https://www.bcmbcmw.tn.gov.in",
                "helpline": "044-28592300",
                "sector": "Education",
            },
            {
                "name": "Free Hostel Facility for BC/MBC Students",
                "description": "Free hostel accommodation for BC/MBC students studying in government educational institutions away from home.",
                "ministry": "BC, MBC & Minorities Welfare Department, Tamil Nadu",
                "benefits_text": "Free accommodation, food, and basic amenities at government hostels.",
                "benefits_amount": "Free hostel accommodation",
                "eligibility_text": "BC/MBC students studying in government institutions, family income below ₹2,50,000, home is far from institution.",
                "required_documents": ["Aadhaar Card", "Community Certificate", "Income Certificate", "Enrollment Certificate"],
                "official_url": "https://www.bcmbcmw.tn.gov.in",
                "application_url": "https://www.bcmbcmw.tn.gov.in",
                "helpline": "044-28592300",
                "sector": "Education",
            },
            {
                "name": "Moovalur Ramamirtham Ammaiyar Higher Education Assurance Scheme",
                "description": "Scholarship for BC/MBC girl students who marry post-20 and are in higher education — encourages delaying marriage.",
                "ministry": "BC, MBC & Minorities Welfare Department, Tamil Nadu",
                "benefits_text": "₹1,000/month scholarship for BC/MBC girl students in higher education who marry after age 20.",
                "benefits_amount": "₹1,000/month",
                "eligibility_text": "BC/MBC girl students in government higher education institutions who have married after 20 years of age.",
                "required_documents": ["Aadhaar Card", "Community Certificate", "Marriage Certificate", "Age Proof", "Enrollment Certificate", "Bank Passbook"],
                "official_url": "https://www.bcmbcmw.tn.gov.in",
                "application_url": "https://www.bcmbcmw.tn.gov.in",
                "helpline": "044-28592300",
                "sector": "Women & Child",
            },
            {
                "name": "Minority Welfare Scholarship",
                "description": "Scholarship for students from minority communities (Muslim, Christian, Buddhist, Sikh, Parsi, Jain) in Tamil Nadu.",
                "ministry": "BC, MBC & Minorities Welfare Department, Tamil Nadu",
                "benefits_text": "Pre-matric and post-matric scholarships for eligible minority students.",
                "benefits_amount": "Varies by level",
                "eligibility_text": "Students from minority communities, family income criteria apply. Tamil Nadu residents.",
                "required_documents": ["Aadhaar Card", "Community/Minority Certificate", "Income Certificate", "Bank Passbook", "Enrollment Certificate"],
                "official_url": "https://www.bcmbcmw.tn.gov.in",
                "application_url": "https://scholarships.gov.in",
                "helpline": "044-28592300",
                "sector": "Education",
            },
        ]


if __name__ == "__main__":
    scraper = BCMBCScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from BC/MBC & Minorities Welfare Dept")
