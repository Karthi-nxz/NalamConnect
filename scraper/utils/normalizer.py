"""
Text normalization utilities for Tamil Nadu scheme data.
Handles Tamil-English mixed text, document alias resolution, and sector inference.
"""
import re
from config import STANDARD_DOCS


def normalize_text(text: str) -> str:
    """
    Clean whitespace, remove control characters, normalize Unicode.
    Preserves Tamil script (U+0B80–U+0BFF) and English.
    """
    if not text:
        return ""
    # Collapse whitespace
    text = re.sub(r"\s+", " ", text)
    # Remove zero-width chars and other control chars
    text = re.sub(r"[\u200b\u200c\u200d\ufeff\xa0]", " ", text)
    # Re-collapse
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def normalize_document_list(docs) -> str:
    """
    Normalize a list (or string) of required documents to a JSON-serializable list.
    Resolves aliases to standard Tamil Nadu document names.
    """
    import json

    if isinstance(docs, str):
        try:
            docs = json.loads(docs)
        except Exception:
            # Split on common separators
            docs = re.split(r"[,;\n•\*]", docs)

    if not isinstance(docs, list):
        return "[]"

    result = []
    for d in docs:
        d = normalize_text(str(d))
        if not d:
            continue
        lower = d.lower()
        matched = False
        for alias, standard in STANDARD_DOCS.items():
            if alias in lower:
                result.append(standard)
                matched = True
                break
        if not matched:
            result.append(d)

    # Deduplicate while preserving order
    seen = set()
    deduped = []
    for item in result:
        if item and item not in seen:
            seen.add(item)
            deduped.append(item)

    return json.dumps(deduped, ensure_ascii=False)


def infer_sector(name: str, description: str, ministry: str) -> str:
    """
    Infer scheme sector from name, description, and ministry keywords.
    Returns one of the 8 TN NalamConnect sectors.
    """
    combined = f"{name} {description} {ministry}".lower()

    if any(w in combined for w in ["magalir", "women", "girl", "child", "mahila", "maternity", "widow", "penn scheme"]):
        return "Women & Child"
    if any(w in combined for w in ["farmer", "kisan", "agri", "crop", "seed", "irrigation", "uzhavar", "fisheries", "horticulture", "animal husbandry"]):
        return "Agriculture"
    if any(w in combined for w in ["health", "hospital", "medical", "insurance", "cmchis", "disease", "maternity", "maruthuvam"]):
        return "Health"
    if any(w in combined for w in ["school", "college", "scholarship", "education", "student", "laptop", "bicycle", "breakfast", "pudhumai", "textbook"]):
        return "Education"
    if any(w in combined for w in ["house", "illam", "housing", "shelter", "pucca", "tnhb"]):
        return "Housing"
    if any(w in combined for w in ["skill", "employment", "job", "naan mudhalvan", "training", "placement", "msme", "self employment"]):
        return "Employment"
    if any(w in combined for w in ["pension", "old age", "disability", "divyang", "destitute", "sc ", "st ", "bc ", "mbc ", "adi dravidar", "tribal", "minority"]):
        return "Social Security"
    if any(w in combined for w in ["rural", "village", "panchayat", "tnrd", "thai scheme", "habitation"]):
        return "Rural Development"

    return "General"


def extract_amount(text: str) -> str:
    """
    Extract a benefit amount string like '₹1,000/month' from a longer text.
    """
    if not text:
        return ""
    patterns = [
        r"₹[\d,]+(?:\s*(?:per|/)\s*(?:month|year|annum|day|week))?",
        r"Rs\.?\s*[\d,]+(?:\s*(?:per|/)\s*(?:month|year|annum|day|week))?",
        r"INR\s*[\d,]+",
    ]
    for pat in patterns:
        match = re.search(pat, text, re.IGNORECASE)
        if match:
            return match.group(0).strip()
    return ""


def slugify(text: str, max_len: int = 40) -> str:
    """Create a URL-safe slug from text."""
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s-]", "", text)
    text = re.sub(r"\s+", "-", text.strip())
    text = re.sub(r"-+", "-", text)
    return text[:max_len].strip("-")
