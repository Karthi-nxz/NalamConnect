"""
Rural Development & Panchayat Raj Department Scraper (tnrd.gov.in)
Covers: Kalaignarin Kanavu Illam, CM Green House Scheme, Namakku Naame Thittam, etc.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES
from utils.normalizer import extract_amount


class RuralDevScraper(BaseScraper):

    BASE_URL    = SOURCES["rural_dev"]["base_url"]
    SCHEMES_URL = SOURCES["rural_dev"]["schemes_url"]

    SUBPAGES = ["/schemes/", "/en/schemes", "/schemes.html"]

    def __init__(self):
        super().__init__("RuralDevelopmentDept", "rural_dev")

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
        items = soup.select(".scheme, .programme, .welfare, li.scheme-item, .card")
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
                "ministry": "Rural Development & Panchayat Raj Department, Government of Tamil Nadu",
                "official_url": url,
                "sector": "Rural Development",
                "helpline": "1800-425-1551",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "Kalaignarin Kanavu Illam (Kalaignar's Dream House Scheme)",
                "description": "A flagship state housing initiative focused on replacing kutcha houses with permanent, disaster-resistant concrete homes for the rural poor in Tamil Nadu.",
                "ministry": "Rural Development & Panchayat Raj Department, Tamil Nadu",
                "benefits_text": "Financial assistance of ₹3.50 lakh to ₹5.00 lakh for building a concrete house.",
                "benefits_amount": "₹3,50,000 - ₹5,00,000",
                "eligibility_text": "Rural families currently living in kutcha/temporary houses, who do not own any other pucca house in Tamil Nadu.",
                "required_documents": ["Aadhaar Card", "Ration Card", "Land Ownership Records / Patta", "Income Certificate", "Bank Passbook", "Passport size photograph"],
                "official_url": "https://www.tnrd.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "1800-425-1551",
                "sector": "Housing",
            },
            {
                "name": "Chief Minister’s Solar Powered Green House Scheme (CMSPGHS)",
                "description": "Solar-powered housing initiative that provides green homes complete with basic amenities and solar-powered lighting systems for the rural poor.",
                "ministry": "Rural Development & Panchayat Raj Department, Tamil Nadu",
                "benefits_text": "Unit cost of ₹2.10 lakh for a green house of 300 sq.ft. with five solar LED lights and solar charger.",
                "benefits_amount": "₹2,10,000 subsidy + solar setup",
                "eligibility_text": "Below Poverty Line (BPL) families in rural areas, possessing a valid patta for the land. Priority to SC/ST, disabled, widow-headed families.",
                "required_documents": ["Aadhaar Card", "BPL Certificate", "Land Records / Patta", "Community Certificate", "Bank Passbook"],
                "official_url": "https://www.tnrd.tn.gov.in",
                "application_url": "https://www.tnesevai.tn.gov.in",
                "helpline": "1800-425-1551",
                "sector": "Housing",
            },
            {
                "name": "Namakku Naame Thittam (Public-Private Partnership)",
                "description": "A community participation scheme designed to execute village and infrastructure works with public contributions paired with government matching grants.",
                "ministry": "Rural Development & Panchayat Raj Department, Tamil Nadu",
                "benefits_text": "Matching grants of 50% to 66% of the total estimated cost of public infrastructure projects like schools, parks, community halls, etc.",
                "benefits_amount": "Up to 66% government funding match",
                "eligibility_text": "Registered Self-Help Groups, NGOs, community members, or public contributors ready to fund the initial portion.",
                "required_documents": ["Project Proposal / Estimate", "Public Contribution Proof (Bank Draft / Receipt)", "No Objection Certificate for Land"],
                "official_url": "https://www.tnrd.tn.gov.in",
                "application_url": "https://www.tnrd.tn.gov.in",
                "helpline": "1800-425-1551",
                "sector": "Rural Development",
            },
        ]


if __name__ == "__main__":
    scraper = RuralDevScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from Rural Development Dept")
