"""
Tamil Nadu Government Portal Scraper (tn.gov.in)
Scrapes the public scheme list at tn.gov.in/scheme/public_schemslist
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES
from utils.normalizer import extract_amount


class TNGovtScraper(BaseScraper):
    """
    Scrapes tn.gov.in/scheme/public_schemslist — the official TN scheme directory.
    The page renders a paginated HTML table of welfare schemes with links to detail pages.
    """

    BASE_URL    = SOURCES["tn_govt"]["base_url"]
    SCHEMES_URL = SOURCES["tn_govt"]["schemes_url"]

    def __init__(self):
        super().__init__("TNGovtPortal", "tn_govt")

    def scrape(self) -> list[dict]:
        schemes = []
        soup = self.get_soup(self.SCHEMES_URL)
        if not soup:
            self.logger.error("Could not load TN Govt scheme list page")
            return []

        # ── Strategy 1: <table> rows (common layout on TN govt portals) ────────
        tables = soup.find_all("table")
        for table in tables:
            rows = table.find_all("tr")
            for row in rows[1:]:  # Skip header row
                cells = row.find_all(["td", "th"])
                if len(cells) < 2:
                    continue

                name_cell = cells[0] if len(cells) >= 1 else None
                dept_cell = cells[1] if len(cells) >= 2 else None

                name = self.text_from(name_cell)
                if not name or len(name) < 4:
                    continue

                # Try to follow the link to the detail page
                link = name_cell.find("a") if name_cell else None
                scheme = self._parse_scheme_row(name, dept_cell, link)
                if scheme:
                    schemes.append(scheme)

        # ── Strategy 2: Card / list items ──────────────────────────────────────
        if not schemes:
            scheme_items = soup.select(".scheme-item, .scheme-card, .scheme-list li, article.scheme")
            for item in scheme_items:
                name_el = item.select_one("h2, h3, h4, .scheme-name, .title")
                if not name_el:
                    continue
                name = self.text_from(name_el)
                if not name or len(name) < 4:
                    continue

                desc_el = item.select_one("p, .description, .scheme-desc")
                link_el = item.find("a")

                scheme = {
                    "name":         name,
                    "description":  self.text_from(desc_el),
                    "official_url": self.absolute_url(self.BASE_URL, link_el["href"]) if link_el and link_el.get("href") else self.BASE_URL,
                    "ministry":     "Government of Tamil Nadu",
                    "sector":       None,
                }
                schemes.append(scheme)

        # ── Strategy 3: Fetch detail pages for top schemes ─────────────────────
        enriched = []
        for s in schemes[:50]:  # Limit to 50 to respect rate limits
            if s.get("official_url") and s["official_url"] != self.BASE_URL:
                detail = self._fetch_detail_page(s)
                enriched.append(detail)
            else:
                enriched.append(s)

        self.logger.info(f"Scraped {len(enriched)} schemes from TN Govt portal")
        return enriched

    def _parse_scheme_row(self, name: str, dept_cell, link_el) -> dict:
        dept = self.text_from(dept_cell) if dept_cell else ""
        url  = ""
        if link_el and link_el.get("href"):
            url = self.absolute_url(self.BASE_URL, link_el["href"])

        return {
            "name":         name,
            "ministry":     dept or "Government of Tamil Nadu",
            "description":  "",
            "official_url": url or self.SCHEMES_URL,
            "sector":       None,
        }

    def _fetch_detail_page(self, scheme: dict) -> dict:
        """Fetch a scheme detail page and extract eligibility, benefits, and documents."""
        url  = scheme.get("official_url", "")
        if not url:
            return scheme

        soup = self.get_soup(url)
        if not soup:
            return scheme

        # Extract description
        desc_el = (
            soup.select_one(".scheme-description, .scheme-details, #description, .content-body p")
            or soup.find("div", {"id": re.compile(r"desc|detail|about", re.I)})
        )
        if desc_el:
            scheme["description"] = self.text_from(desc_el)

        # Extract eligibility
        elig_el = soup.find(string=lambda t: t and "eligib" in t.lower())
        if elig_el:
            parent = elig_el.find_parent()
            if parent:
                next_el = parent.find_next_sibling()
                if next_el:
                    scheme["eligibility_text"] = self.text_from(next_el)

        # Extract benefits
        benefit_el = soup.find(string=lambda t: t and "benefit" in t.lower())
        if benefit_el:
            parent = benefit_el.find_parent()
            if parent:
                next_el = parent.find_next_sibling()
                if next_el:
                    benefits_text = self.text_from(next_el)
                    scheme["benefits_text"]   = benefits_text
                    scheme["benefits_amount"] = extract_amount(benefits_text)

        # Extract documents
        docs_el = soup.find(string=lambda t: t and "document" in t.lower())
        if docs_el:
            parent = docs_el.find_parent()
            if parent:
                ul = parent.find_next("ul")
                if ul:
                    scheme["required_documents"] = [
                        self.text_from(li) for li in ul.find_all("li")
                        if self.text_from(li)
                    ]

        # Extract helpline
        helpline_el = soup.find(string=lambda t: t and ("helpline" in t.lower() or "toll free" in t.lower()))
        if helpline_el:
            nums = __import__("re").findall(r"[\d\-+]{8,}", str(helpline_el))
            if nums:
                scheme["helpline"] = nums[0]

        return scheme


import re  # needed at module level for _fetch_detail_page

if __name__ == "__main__":
    scraper = TNGovtScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from TN Government Portal")
