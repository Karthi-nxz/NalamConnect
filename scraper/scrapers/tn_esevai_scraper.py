"""
Tamil Nadu e-Sevai Portal Scraper (tnesevai.tn.gov.in)
Collects citizen services, their required documents, and application procedures.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES
from utils.normalizer import extract_amount


class TNESevaiScraper(BaseScraper):
    """
    Scrapes Tamil Nadu e-Sevai citizen services portal.
    Collects services, required documents, fees, and online application links.
    """

    BASE_URL = SOURCES["tn_esevai"]["base_url"]

    # Known department service page paths on e-Sevai
    DEPT_URLS = [
        "/citizen/services/social-welfare",
        "/citizen/services/revenue",
        "/citizen/services/agriculture",
        "/citizen/services/health",
        "/citizen/services/education",
        "/citizen/services/labour",
        "/citizen/services/housing",
        "/citizen/services/rural-development",
    ]

    def __init__(self):
        super().__init__("TNeSevai", "tn_esevai")

    def scrape(self) -> list[dict]:
        schemes = []
        seen = set()

        # Try the main services listing page first
        main_soup = self.get_soup(f"{self.BASE_URL}/citizen/services")
        if main_soup:
            services = self._parse_services_listing(main_soup)
            for s in services:
                if s["name"] not in seen:
                    seen.add(s["name"])
                    schemes.append(s)

        # Try each department sub-page
        for path in self.DEPT_URLS:
            url = f"{self.BASE_URL}{path}"
            soup = self.get_soup(url)
            if not soup:
                continue
            services = self._parse_services_listing(soup)
            for s in services:
                if s["name"] not in seen:
                    seen.add(s["name"])
                    schemes.append(s)

        self.logger.info(f"Found {len(schemes)} e-Sevai services")
        return schemes

    def _parse_services_listing(self, soup) -> list[dict]:
        services = []

        # Pattern 1: <div class="service-item"> or similar cards
        items = soup.select(".service-item, .service-card, .service-box, li.service")
        for item in items:
            s = self._parse_service_item(item)
            if s:
                services.append(s)

        # Pattern 2: Table rows
        if not services:
            for row in soup.select("table tbody tr"):
                cells = row.find_all("td")
                if len(cells) < 2:
                    continue
                name = self.text_from(cells[0])
                if not name or len(name) < 4:
                    continue
                link = cells[0].find("a")
                services.append({
                    "name":        name,
                    "description": self.text_from(cells[1]) if len(cells) > 1 else "",
                    "ministry":    "Tamil Nadu e-Sevai",
                    "official_url": self.absolute_url(self.BASE_URL, link["href"]) if link and link.get("href") else self.BASE_URL,
                    "application_url": self.absolute_url(self.BASE_URL, link["href"]) if link and link.get("href") else "",
                    "category":    "e-Sevai Service",
                    "helpline":    "1800-425-1100",  # TN e-Sevai helpline
                })

        return services

    def _parse_service_item(self, item) -> dict | None:
        name_el = item.select_one("h2, h3, h4, .service-name, .title, strong")
        if not name_el:
            return None
        name = self.text_from(name_el)
        if not name or len(name) < 4:
            return None

        desc_el  = item.select_one("p, .description, .service-desc")
        link_el  = item.find("a")
        dept_el  = item.select_one(".dept, .department, .category")

        # Extract document list if present
        docs = [self.text_from(li) for li in item.select("ul li") if self.text_from(li)]

        return {
            "name":               name,
            "description":        self.text_from(desc_el),
            "ministry":           self.text_from(dept_el) or "Tamil Nadu e-Sevai",
            "official_url":       self.absolute_url(self.BASE_URL, link_el["href"]) if link_el and link_el.get("href") else self.BASE_URL,
            "application_url":    self.absolute_url(self.BASE_URL, link_el["href"]) if link_el and link_el.get("href") else "",
            "required_documents": docs,
            "category":           "e-Sevai Service",
            "helpline":           "1800-425-1100",
        }


if __name__ == "__main__":
    scraper = TNESevaiScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} services from Tamil Nadu e-Sevai Portal")
