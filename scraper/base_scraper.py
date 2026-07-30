"""
BaseScraper — Abstract base class for all Tamil Nadu Government portal scrapers.
Provides fetch-with-retry, HTML parsing, text normalization, and JSON output.
"""

import json
import re
import time
import traceback
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

from config import (
    DEFAULT_HEADERS,
    DELAY_BETWEEN_REQUESTS_S,
    MAX_RETRIES,
    OUTPUT_DIR,
    REQUEST_TIMEOUT_S,
    DEPT_SECTOR_MAP,
    STANDARD_DOCS,
)
from utils.logger import get_logger
from utils.normalizer import normalize_text, normalize_document_list, infer_sector


class BaseScraper(ABC):
    """Abstract base for all TN government portal scrapers."""

    def __init__(self, name: str, source_id: str):
        self.name       = name
        self.source_id  = source_id
        self.logger     = get_logger(name)
        self.session    = requests.Session()
        self.session.headers.update(DEFAULT_HEADERS)
        self.session.verify = False  # Many TN govt sites have self-signed certs

    # ── Must implement ────────────────────────────────────────────────────────

    @abstractmethod
    def scrape(self) -> list[dict]:
        """
        Main entry point. Return a list of raw scheme dicts.
        Each dict must have at minimum: 'name', 'description'.
        """

    # ── HTTP helpers ──────────────────────────────────────────────────────────

    def get(self, url: str, **kwargs) -> Optional[requests.Response]:
        """GET with retry and rate limiting."""
        for attempt in range(1, MAX_RETRIES + 1):
            try:
                time.sleep(DELAY_BETWEEN_REQUESTS_S * (attempt - 1))
                resp = self.session.get(
                    url,
                    timeout=REQUEST_TIMEOUT_S,
                    **kwargs,
                )
                resp.raise_for_status()
                return resp
            except requests.exceptions.SSLError:
                # Retry without SSL verification
                try:
                    resp = self.session.get(url, timeout=REQUEST_TIMEOUT_S, verify=False, **kwargs)
                    resp.raise_for_status()
                    return resp
                except Exception as e:
                    self.logger.warning(f"Attempt {attempt}/{MAX_RETRIES} failed (SSL): {e}")
            except Exception as e:
                self.logger.warning(f"Attempt {attempt}/{MAX_RETRIES} failed for {url}: {e}")
                if attempt < MAX_RETRIES:
                    time.sleep(2 * attempt)
        self.logger.error(f"All {MAX_RETRIES} attempts failed for {url}")
        return None

    def get_soup(self, url: str, **kwargs) -> Optional[BeautifulSoup]:
        """GET and parse HTML to BeautifulSoup."""
        resp = self.get(url, **kwargs)
        if resp is None:
            return None
        return BeautifulSoup(resp.text, "lxml")

    def get_json(self, url: str, **kwargs) -> Optional[Any]:
        """GET and parse JSON response."""
        resp = self.get(url, headers={"Accept": "application/json"}, **kwargs)
        if resp is None:
            return None
        try:
            return resp.json()
        except ValueError as e:
            self.logger.error(f"Failed to parse JSON from {url}: {e}")
            return None

    def absolute_url(self, base: str, href: str) -> str:
        """Resolve a potentially relative URL to absolute."""
        if not href:
            return base
        return urljoin(base, href)

    # ── Text helpers ──────────────────────────────────────────────────────────

    def clean(self, text: str) -> str:
        """Clean whitespace and non-printable chars from text."""
        return normalize_text(text)

    def text_from(self, soup_el) -> str:
        """Extract and clean text from a BeautifulSoup element."""
        if soup_el is None:
            return ""
        return self.clean(soup_el.get_text(separator=" "))

    # ── Normalization ─────────────────────────────────────────────────────────

    def normalize_scheme(self, raw: dict) -> dict:
        """
        Convert a raw scraped dict to the standard NalamConnect scheme format.
        """
        name = self.clean(raw.get("name", ""))
        if not name:
            return None

        description = self.clean(raw.get("description", ""))
        eligibility  = self.clean(raw.get("eligibility_text", raw.get("eligibility", "")))
        benefits     = self.clean(raw.get("benefits_text", raw.get("benefits", "")))
        ministry     = self.clean(raw.get("ministry", raw.get("department", "")))
        sector       = raw.get("sector") or infer_sector(name, description, ministry)

        return {
            "scheme_id":             raw.get("scheme_id") or self._generate_id(name),
            "name":                  name,
            "name_hindi":            self.clean(raw.get("name_tamil", "")),  # reuse name_hindi column for Tamil
            "ministry":              self._normalize_ministry(ministry),
            "department":            ministry,
            "category":              raw.get("category", "Welfare"),
            "sector":                sector,
            "description":           description,
            "description_simple":    self.clean(raw.get("description_simple", "")),
            "eligibility_text":      eligibility,
            "eligibility_structured": raw.get("eligibility_structured", "{}"),
            "benefits_text":         benefits,
            "benefits_amount":       self.clean(raw.get("benefits_amount", "")),
            "required_documents":    normalize_document_list(raw.get("required_documents", [])),
            "application_process":   self.clean(raw.get("application_process", "")),
            "official_url":          raw.get("official_url") or raw.get("url", ""),
            "application_url":       raw.get("application_url", ""),
            "helpline":              raw.get("helpline", ""),
            "source_portal":         self.source_id,
            "is_active":             1,
        }

    def _generate_id(self, name: str) -> str:
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:40]
        return f"{self.source_id}-{slug}"

    def _normalize_ministry(self, dept: str) -> str:
        lower = dept.lower()
        for key, sector in DEPT_SECTOR_MAP.items():
            if key in lower:
                return f"{dept} — Government of Tamil Nadu"
        return dept or "Government of Tamil Nadu"

    # ── Output ────────────────────────────────────────────────────────────────

    def run(self) -> list[dict]:
        """
        Public entry point: run scrape(), normalize, validate, and save to JSON.
        Returns list of normalized scheme dicts.
        """
        self.logger.info(f"Starting scrape from {self.name}...")
        raw_schemes = []

        try:
            raw_schemes = self.scrape()
        except Exception as e:
            self.logger.error(f"Scrape failed: {e}")
            self.logger.debug(traceback.format_exc())

        normalized = []
        for raw in raw_schemes:
            try:
                s = self.normalize_scheme(raw)
                if s and s["name"] and len(s["name"]) > 3:
                    normalized.append(s)
            except Exception as e:
                self.logger.warning(f"Failed to normalize scheme '{raw.get('name','?')}': {e}")

        self.logger.info(f"Collected {len(normalized)} valid schemes (from {len(raw_schemes)} raw)")
        self._save_output(normalized)
        return normalized

    def _save_output(self, schemes: list[dict]):
        """Write results to scraper/output/<source_id>.json"""
        out_path = OUTPUT_DIR / f"{self.source_id}.json"
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "source_id":    self.source_id,
                    "source_name":  self.name,
                    "scraped_at":   time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                    "count":        len(schemes),
                    "schemes":      schemes,
                },
                f,
                ensure_ascii=False,
                indent=2,
            )
        self.logger.info(f"Saved {len(schemes)} schemes → {out_path}")
