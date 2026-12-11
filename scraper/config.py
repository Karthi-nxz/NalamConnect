"""
Tamil Nadu Government Portal Scraper — Configuration
All portal URLs, CSS selectors, and rate-limit settings.
"""
import os
from pathlib import Path

# ─── Paths ────────────────────────────────────────────────────────────────────
BASE_DIR   = Path(__file__).parent
OUTPUT_DIR = BASE_DIR / "output"
OUTPUT_DIR.mkdir(exist_ok=True)

# ─── Rate Limiting ────────────────────────────────────────────────────────────
DELAY_BETWEEN_REQUESTS_S = float(os.getenv("SCRAPE_DELAY_S", "2.0"))
MAX_RETRIES               = int(os.getenv("SCRAPE_MAX_RETRIES", "3"))
REQUEST_TIMEOUT_S         = int(os.getenv("SCRAPE_TIMEOUT_S", "20"))

# ─── HTTP Headers (mimic a real browser) ─────────────────────────────────────
DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9,ta;q=0.8",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
    "Cache-Control": "no-cache",
}

# ─── Tamil Nadu Government Portal Sources ─────────────────────────────────────

SOURCES = {
    "tn_govt": {
        "name": "Tamil Nadu Government Portal",
        "base_url": "https://www.tn.gov.in",
        "schemes_url": "https://www.tn.gov.in/scheme/public_schemslist",
        "enabled": True,
        "priority": 5,
    },
    "tn_esevai": {
        "name": "Tamil Nadu e-Sevai Portal",
        "base_url": "https://www.tnesevai.tn.gov.in",
        "services_url": "https://www.tnesevai.tn.gov.in/citizen/services",
        "api_url": "https://www.tnesevai.tn.gov.in/api/services",
        "enabled": True,
        "priority": 5,
    },
    "tn_open_data": {
        "name": "Tamil Nadu Open Government Data Portal",
        "base_url": "https://tn.data.gov.in",
        "api_base": "https://tn.data.gov.in/api/3/action",
        "api_key": os.getenv("TN_OPEN_DATA_API_KEY", ""),
        "enabled": True,
        "priority": 5,
    },
    "social_welfare": {
        "name": "Social Welfare & Women Empowerment Dept",
        "base_url": "https://www.socialwelfare.tn.gov.in",
        "schemes_url": "https://www.socialwelfare.tn.gov.in/schemes",
        "enabled": True,
        "priority": 4,
    },
    "agriculture": {
        "name": "Agriculture Department",
        "base_url": "https://www.agri.tn.gov.in",
        "schemes_url": "https://www.agri.tn.gov.in/en/schemes",
        "enabled": True,
        "priority": 4,
    },
    "health": {
        "name": "Health & Family Welfare Department",
        "base_url": "https://www.tnhealth.tn.gov.in",
        "schemes_url": "https://www.tnhealth.tn.gov.in/en/scheme",
        "enabled": True,
        "priority": 4,
    },
    "school_education": {
        "name": "School Education Department",
        "base_url": "https://www.schooleducation.tn.gov.in",
        "schemes_url": "https://www.schooleducation.tn.gov.in/en/welfareschemes",
        "enabled": True,
        "priority": 4,
    },
    "higher_education": {
        "name": "Higher Education Department",
        "base_url": "https://www.highereducation.tn.gov.in",
        "schemes_url": "https://www.highereducation.tn.gov.in/en/schemes",
        "enabled": True,
        "priority": 3,
    },
    "rural_dev": {
        "name": "Rural Development & Panchayati Raj Dept",
        "base_url": "https://www.tnrd.gov.in",
        "schemes_url": "https://www.tnrd.gov.in/schemes/",
        "enabled": True,
        "priority": 4,
    },
    "bc_mbc": {
        "name": "BC, MBC & Minorities Welfare Dept",
        "base_url": "https://www.bcmbcmw.tn.gov.in",
        "schemes_url": "https://www.bcmbcmw.tn.gov.in/en/schemesandprogrammes",
        "enabled": True,
        "priority": 5,
    },
    "adi_dravidar": {
        "name": "Adi Dravidar & Tribal Welfare Dept",
        "base_url": "https://www.adwelfare.tn.gov.in",
        "schemes_url": "https://www.adwelfare.tn.gov.in/en/schemes",
        "enabled": True,
        "priority": 4,
    },
    "tnega": {
        "name": "Tamil Nadu e-Governance Agency",
        "base_url": "https://www.tnega.tn.gov.in",
        "services_url": "https://www.tnega.tn.gov.in/en/services",
        "enabled": True,
        "priority": 3,
    },
    "differently_abled": {
        "name": "Welfare of Differently Abled Persons Dept",
        "base_url": "https://scd.tn.gov.in",
        "schemes_url": "https://scd.tn.gov.in/en/schemes",
        "enabled": True,
        "priority": 4,
    },
    "tn_rights": {
        "name": "Tamil Nadu Social Protection (TN-RIGHTS)",
        "base_url": "https://rights.tn.gov.in",
        "schemes_url": "https://rights.tn.gov.in/schemes",
        "enabled": True,
        "priority": 5,
    },
}

# ─── Department → TN Sector Mapping ──────────────────────────────────────────
DEPT_SECTOR_MAP = {
    "social welfare":       "Women & Child",
    "women empowerment":    "Women & Child",
    "child development":    "Women & Child",
    "agriculture":          "Agriculture",
    "agri":                 "Agriculture",
    "horticulture":         "Agriculture",
    "fisheries":            "Agriculture",
    "animal husbandry":     "Agriculture",
    "health":               "Health",
    "family welfare":       "Health",
    "medical":              "Health",
    "school education":     "Education",
    "higher education":     "Education",
    "skill development":    "Employment",
    "labour":               "Employment",
    "employment":           "Employment",
    "msme":                 "Employment",
    "industries":           "Employment",
    "housing":              "Housing",
    "tnhb":                 "Housing",
    "rural development":    "Rural Development",
    "panchayati raj":       "Rural Development",
    "tnrd":                 "Rural Development",
    "bc mbc":               "Social Security",
    "backward class":       "Social Security",
    "adi dravidar":         "Social Security",
    "tribal":               "Social Security",
    "pension":              "Social Security",
    "disability":           "Social Security",
    "minority":             "Social Security",
    "differently abled":    "Social Security",
    "rights":               "Social Security",
}

# ─── Standard Documents (Tamil Nadu) ─────────────────────────────────────────
STANDARD_DOCS = {
    "aadhaar": "Aadhaar Card",
    "aadhar": "Aadhaar Card",
    "uid": "Aadhaar Card",
    "ration card": "Ration Card",
    "community certificate": "Community Certificate",
    "caste certificate": "Community Certificate",
    "income certificate": "Income Certificate",
    "income proof": "Income Certificate",
    "bank passbook": "Bank Passbook",
    "bank account": "Bank Account",
    "land record": "Land Ownership Records",
    "patta": "Land Ownership Records (Patta)",
    "chitta": "Land Records (Chitta/Adangal)",
    "adangal": "Land Records (Chitta/Adangal)",
    "birth certificate": "Birth Certificate",
    "death certificate": "Death Certificate",
    "school certificate": "School Certificate",
    "tc": "Transfer Certificate",
    "transfer certificate": "Transfer Certificate",
    "disability certificate": "Disability Certificate",
}
