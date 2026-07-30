"""
Social Welfare & Women Empowerment Department Scraper
Source: socialwelfare.tn.gov.in
High priority — covers Kalaignar Magalir Urimai, widow pension, old age pension, etc.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES
from utils.normalizer import extract_amount


class SocialWelfareScraper(BaseScraper):

    BASE_URL    = SOURCES["social_welfare"]["base_url"]
    SCHEMES_URL = SOURCES["social_welfare"]["schemes_url"]

    # Known sub-pages with scheme lists
    SCHEME_SUBPAGES = [
        "/schemes",
        "/en/schemes",
        "/schemes-and-programmes",
        "/welfare-schemes",
    ]

    def __init__(self):
        super().__init__("SocialWelfareDept", "social_welfare")

    def scrape(self) -> list[dict]:
        schemes = []
        seen = set()

        for subpath in self.SCHEME_SUBPAGES:
            url = f"{self.BASE_URL}{subpath}"
            soup = self.get_soup(url)
            if not soup:
                continue

            found = self._extract_schemes(soup, url)
            for s in found:
                key = s["name"].lower().strip()
                if key not in seen:
                    seen.add(key)
                    schemes.append(s)

            if schemes:  # Stop after first successful page
                break

        # Fallback: hardcoded known schemes if site is unreachable
        if not schemes:
            self.logger.warning("Site unreachable — using curated fallback data")
            schemes = self._curated_fallback()

        return schemes

    def _extract_schemes(self, soup, page_url: str) -> list[dict]:
        results = []

        # Try scheme cards / list items
        items = soup.select(
            ".scheme-item, .scheme-card, .programme, "
            "li.scheme, article.scheme, .welfare-scheme"
        )

        # Fallback: any heading-level link in main content
        if not items:
            content = soup.select_one("main, #main-content, .content-area, #content")
            if content:
                items = content.find_all(["h2", "h3", "h4"])

        for item in items:
            name_el = item.select_one("h2, h3, h4, a, .title") or item
            name    = self.text_from(name_el)
            if not name or len(name) < 5:
                continue

            link_el = item.find("a") or (item if item.name == "a" else None)
            url     = self.absolute_url(self.BASE_URL, link_el["href"]) if link_el and link_el.get("href") else page_url

            desc_el = item.select_one("p, .description") or item.find_next_sibling("p")
            results.append({
                "name":        name,
                "description": self.text_from(desc_el),
                "ministry":    "Department of Social Welfare & Women Empowerment, Tamil Nadu",
                "official_url": url,
                "sector":      "Women & Child",
                "helpline":    "044-28555201",
            })

        return results

    def _curated_fallback(self) -> list[dict]:
        """Returns curated data when the live site is unreachable."""
        return [
            {
                "name": "Kalaignar Magalir Urimai Thittam",
                "description": "Monthly financial assistance of ₹1,000 to eligible women heads of household to improve economic status and financial independence.",
                "ministry": "Department of Social Welfare & Women Empowerment, TN",
                "benefits_text": "₹1,000 per month via DBT",
                "benefits_amount": "₹1,000/month",
                "eligibility_text": "Women aged 21+ who are head of household, annual income below ₹2,50,000, Tamil Nadu resident",
                "required_documents": ["Aadhaar Card", "Bank Passbook", "Ration Card", "Income Certificate", "Community Certificate"],
                "official_url": "https://magalir.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "044-28555201",
                "sector": "Women & Child",
            },
            {
                "name": "Old Age Pension Scheme",
                "description": "Monthly pension of ₹1,000 for elderly citizens aged 60 years and above from low-income families in Tamil Nadu.",
                "ministry": "Department of Social Welfare, Tamil Nadu",
                "benefits_text": "₹1,000 per month pension",
                "benefits_amount": "₹1,000/month",
                "eligibility_text": "Tamil Nadu residents aged 60+, annual income below ₹72,000, no other pension",
                "required_documents": ["Aadhaar Card", "Age Proof", "Income Certificate", "Bank Passbook", "Ration Card"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "044-28555201",
                "sector": "Social Security",
            },
            {
                "name": "Widow Pension Scheme",
                "description": "Monthly pension for widows from low-income families in Tamil Nadu.",
                "ministry": "Department of Social Welfare, Tamil Nadu",
                "benefits_text": "₹1,000 per month",
                "benefits_amount": "₹1,000/month",
                "eligibility_text": "Tamil Nadu widows aged 18+, annual income below ₹72,000",
                "required_documents": ["Aadhaar Card", "Husband's Death Certificate", "Income Certificate", "Bank Passbook"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "044-28555201",
                "sector": "Social Security",
            },
            {
                "name": "Differently Abled Pension Scheme",
                "description": "Monthly pension for persons with disabilities from low-income families in Tamil Nadu.",
                "ministry": "Differently Abled Welfare Department, Tamil Nadu",
                "benefits_text": "₹1,000 per month",
                "benefits_amount": "₹1,000/month",
                "eligibility_text": "Minimum 40% disability certified by government medical board, annual income below ₹72,000",
                "required_documents": ["Aadhaar Card", "Disability Certificate", "Income Certificate", "Bank Passbook"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "044-28555201",
                "sector": "Social Security",
            },
            {
                "name": "Marriage Assistance Scheme",
                "description": "Financial assistance for marriage of daughters from SC/ST/BC/MBC families.",
                "ministry": "Department of Social Welfare, Tamil Nadu",
                "benefits_text": "₹50,000 for SC/ST, ₹25,000 for BC/MBC",
                "benefits_amount": "₹25,000–₹50,000",
                "eligibility_text": "Tamil Nadu SC/ST/BC/MBC families, annual income below ₹72,000, bride must be 18+",
                "required_documents": ["Aadhaar Card", "Community Certificate", "Income Certificate", "Marriage Registration Certificate", "Bank Passbook"],
                "official_url": "https://www.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "044-28555201",
                "sector": "Women & Child",
            },
        ]


if __name__ == "__main__":
    scraper = SocialWelfareScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from Social Welfare Department")
