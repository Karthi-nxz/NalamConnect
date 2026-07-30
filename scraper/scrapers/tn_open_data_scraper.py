"""
Tamil Nadu Open Government Data Portal Scraper (tn.data.gov.in)
Uses the CKAN-compatible REST API — no HTML scraping needed.
Fetches datasets about TN welfare schemes, department statistics, and beneficiary data.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import json
from base_scraper import BaseScraper
from config import SOURCES


class TNOpenDataScraper(BaseScraper):
    """
    Tamil Nadu Open Government Data Portal — CKAN API.
    Endpoint: https://tn.data.gov.in/api/3/action/package_search
    """

    API_BASE = SOURCES["tn_open_data"]["api_base"]
    API_KEY  = SOURCES["tn_open_data"]["api_key"]

    # Search terms that target welfare scheme datasets
    SEARCH_QUERIES = [
        "welfare scheme",
        "social welfare",
        "beneficiary",
        "pension",
        "scholarship",
        "housing scheme",
        "agriculture scheme",
        "health scheme",
    ]

    def __init__(self):
        super().__init__("TNOpenData", "tn_open_data")

    def scrape(self) -> list[dict]:
        schemes = []
        seen_ids = set()

        for query in self.SEARCH_QUERIES:
            results = self._search_packages(query)
            for pkg in results:
                pkg_id = pkg.get("id", "")
                if pkg_id in seen_ids:
                    continue
                seen_ids.add(pkg_id)

                scheme = self._package_to_scheme(pkg)
                if scheme:
                    schemes.append(scheme)

        self.logger.info(f"Found {len(schemes)} welfare-related datasets")
        return schemes

    def _search_packages(self, query: str) -> list[dict]:
        """Search CKAN for packages matching a query."""
        params = {
            "q":    query,
            "rows": 20,
            "start": 0,
        }
        headers = {}
        if self.API_KEY:
            headers["Authorization"] = self.API_KEY

        data = self.get_json(
            f"{self.API_BASE}/package_search",
            params=params,
            headers=headers,
        )
        if not data or not data.get("success"):
            self.logger.warning(f"No results for query: '{query}'")
            return []

        return data.get("result", {}).get("results", [])

    def _package_to_scheme(self, pkg: dict) -> dict | None:
        """Convert a CKAN package to a NalamConnect scheme dict."""
        title = pkg.get("title", "") or pkg.get("name", "")
        if not title or len(title) < 5:
            return None

        notes = pkg.get("notes", "") or pkg.get("description", "")
        org   = pkg.get("organization", {}) or {}
        dept  = org.get("title", "Government of Tamil Nadu")

        # Extract resources (download links for datasets)
        resources = pkg.get("resources", [])
        data_url  = next(
            (r.get("url", "") for r in resources if r.get("format", "").upper() in ["CSV", "JSON", "XLSX", "XLS"]),
            pkg.get("url", ""),
        )

        return {
            "name":         f"[Dataset] {title}",
            "description":  notes or f"Open government dataset: {title}",
            "ministry":     dept,
            "official_url": f"https://tn.data.gov.in/dataset/{pkg.get('name', '')}",
            "application_url": data_url or "",
            "sector":       None,
            "category":     "Open Data",
            "benefits_text": f"Access to government data: {title}",
            "eligibility_text": "Available to all citizens and researchers",
            "required_documents": [],
        }


if __name__ == "__main__":
    scraper = TNOpenDataScraper()
    results = scraper.run()
    print(f"\nFetched {len(results)} datasets from TN Open Data Portal")
