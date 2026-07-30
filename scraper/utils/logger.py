"""
Logging utility for Tamil Nadu scrapers.
Uses Python's built-in logging with rich formatting.
"""
import logging
import sys
from functools import lru_cache

try:
    from rich.logging import RichHandler
    _HAS_RICH = True
except ImportError:
    _HAS_RICH = False


@lru_cache(maxsize=None)
def get_logger(name: str) -> logging.Logger:
    """Get or create a logger for a scraper module."""
    logger = logging.getLogger(f"tn_scraper.{name}")
    if logger.handlers:
        return logger  # Already configured

    logger.setLevel(logging.DEBUG)

    if _HAS_RICH:
        handler = RichHandler(
            rich_tracebacks=True,
            markup=True,
            show_path=False,
        )
        fmt = "%(message)s"
    else:
        handler = logging.StreamHandler(sys.stdout)
        fmt = f"%(asctime)s [{name}] %(levelname)s: %(message)s"

    handler.setFormatter(logging.Formatter(fmt, datefmt="%H:%M:%S"))
    logger.addHandler(handler)
    logger.propagate = False
    return logger
