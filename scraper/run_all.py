#!/usr/bin/env python3
"""
NalamConnect Tamil Nadu Government Scraper — Main Orchestrator
Runs all scrapers, aggregates results, deduplicates, and writes merged output.

Usage:
    python run_all.py                # Run all enabled scrapers
    python run_all.py --dry-run      # Test without saving output
    python run_all.py --source tn_govt   # Run a specific scraper
    python run_all.py --list         # List all available scrapers
"""

import argparse
import json
import sys
import time
import traceback
from pathlib import Path

# Add scraper root to path
sys.path.insert(0, str(Path(__file__).parent))

from config import OUTPUT_DIR, SOURCES
from utils.logger import get_logger
from utils.normalizer import normalize_text

logger = get_logger("Orchestrator")

# ─── Registry of all scrapers ─────────────────────────────────────────────────
def get_scraper_registry():
    """Import all scraper classes lazily to handle missing deps gracefully."""
    registry = {}

    def _try_import(source_id, module_path, class_name):
        try:
            mod = __import__(module_path, fromlist=[class_name])
            registry[source_id] = getattr(mod, class_name)
        except ImportError as e:
            logger.warning(f"Cannot import {class_name}: {e}")
        except Exception as e:
            logger.warning(f"Error loading {class_name}: {e}")

    _try_import("tn_govt",       "scrapers.tn_govt_scraper",      "TNGovtScraper")
    _try_import("tn_esevai",     "scrapers.tn_esevai_scraper",     "TNESevaiScraper")
    _try_import("tn_open_data",  "scrapers.tn_open_data_scraper",  "TNOpenDataScraper")
    _try_import("social_welfare","scrapers.dept_social_welfare",   "SocialWelfareScraper")
    _try_import("tn_agri",       "scrapers.dept_agriculture",      "AgricultureScraper")
    _try_import("tn_health",     "scrapers.dept_health",           "HealthScraper")
    _try_import("tn_school_edu", "scrapers.dept_school_edu",       "SchoolEducationScraper")
    _try_import("tn_bcmbc",      "scrapers.dept_bc_mbc",           "BCMBCScraper")
    _try_import("tn_adi_dravidar","scrapers.dept_adi_dravidar",    "AdiDravidarScraper")
    _try_import("tn_nega",       "scrapers.tnega_scraper",         "TNEGAScraper")
    _try_import("rural_dev",     "scrapers.dept_rural_dev",        "RuralDevScraper")
    _try_import("differently_abled", "scrapers.dept_differently_abled", "DifferentlyAbledScraper")
    _try_import("tn_rights",     "scrapers.dept_tn_rights",        "TNRightsScraper")

    return registry


# ─── Deduplication ────────────────────────────────────────────────────────────
def deduplicate(schemes: list[dict]) -> list[dict]:
    """Remove duplicate schemes by name similarity."""
    seen = {}
    for s in schemes:
        # Create a normalized key: lowercase, no spaces/special chars
        key = normalize_text(s.get("name", "")).lower()
        key = "".join(c for c in key if c.isalnum())

        if key not in seen:
            seen[key] = s
        else:
            # Keep the one with more data
            existing = seen[key]
            if _score(s) > _score(existing):
                seen[key] = s

    return list(seen.values())


def _score(s: dict) -> int:
    score = 0
    if s.get("description") and len(s["description"]) > 50:   score += 3
    if s.get("eligibility_text") and len(s["eligibility_text"]) > 20: score += 2
    if s.get("benefits_text"):    score += 2
    if s.get("required_documents") and s["required_documents"] != "[]": score += 1
    if s.get("official_url"):     score += 1
    if s.get("application_url"): score += 1
    if s.get("helpline"):         score += 1
    return score


# ─── Main orchestrator ────────────────────────────────────────────────────────
def run_all(dry_run: bool = False, source_filter: str = None) -> dict:
    """
    Run all registered scrapers and aggregate results.
    Returns a summary dict with counts and errors.
    """
    registry = get_scraper_registry()
    if not registry:
        logger.error("No scrapers could be loaded. Check your Python environment.")
        return {"total": 0, "errors": ["No scrapers available"]}

    if source_filter:
        if source_filter not in registry:
            logger.error(f"Unknown source: '{source_filter}'. Available: {list(registry.keys())}")
            return {"total": 0, "errors": [f"Unknown source: {source_filter}"]}
        registry = {source_filter: registry[source_filter]}

    all_schemes = []
    results = {}
    total_start = time.time()

    logger.info(f"\n{'='*60}")
    logger.info(f"NalamConnect TN Scraper — Running {len(registry)} scrapers")
    logger.info(f"{'='*60}\n")

    for source_id, ScraperClass in registry.items():
        if not SOURCES.get(source_id, {}).get("enabled", True):
            logger.info(f"[SKIP] {source_id} is disabled in config.py")
            results[source_id] = {"status": "disabled", "count": 0}
            continue

        start = time.time()
        try:
            scraper  = ScraperClass()
            schemes  = scraper.run() if not dry_run else []
            elapsed  = round(time.time() - start, 1)
            results[source_id] = {"status": "ok", "count": len(schemes), "elapsed": elapsed}
            all_schemes.extend(schemes)
            logger.info(f"✅ {source_id}: {len(schemes)} schemes in {elapsed}s")
        except Exception as e:
            elapsed = round(time.time() - start, 1)
            results[source_id] = {"status": "error", "count": 0, "error": str(e), "elapsed": elapsed}
            logger.error(f"❌ {source_id} failed: {e}")
            logger.debug(traceback.format_exc())

    # Deduplicate and write merged output
    deduped = deduplicate(all_schemes)
    total_elapsed = round(time.time() - total_start, 1)

    logger.info(f"\n{'='*60}")
    logger.info(f"Total collected: {len(all_schemes)} → {len(deduped)} after deduplication")
    logger.info(f"Total time: {total_elapsed}s")
    logger.info(f"{'='*60}\n")

    if not dry_run and deduped:
        merged_path = OUTPUT_DIR / "merged.json"
        with open(merged_path, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "scraped_at":    time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                    "total":         len(deduped),
                    "by_source":     {src: r["count"] for src, r in results.items()},
                    "schemes":       deduped,
                },
                f,
                ensure_ascii=False,
                indent=2,
            )
        logger.info(f"Merged output saved → {merged_path}")

    return {
        "total":   len(deduped),
        "raw":     len(all_schemes),
        "elapsed": total_elapsed,
        "sources": results,
        "dry_run": dry_run,
    }


# ─── CLI ─────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="NalamConnect Tamil Nadu Government Scheme Scraper"
    )
    parser.add_argument("--dry-run",  action="store_true", help="Test without writing output files")
    parser.add_argument("--source",   type=str, help="Run a specific scraper by source_id")
    parser.add_argument("--list",     action="store_true", help="List available scrapers and exit")
    args = parser.parse_args()

    if args.list:
        registry = get_scraper_registry()
        print("\nAvailable scrapers:")
        for sid in registry:
            src = SOURCES.get(sid, {})
            status = "✅ enabled" if src.get("enabled", True) else "⏸ disabled"
            print(f"  {sid:25s}  {status}  ({src.get('name', '')})")
        sys.exit(0)

    result = run_all(dry_run=args.dry_run, source_filter=args.source)
    print(f"\n📊 Summary: {result['total']} schemes collected in {result['elapsed']}s")
    if result.get("dry_run"):
        print("   (dry-run mode — no files written)")
