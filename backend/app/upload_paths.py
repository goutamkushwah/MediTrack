"""Resolved upload directory under backend/."""

from pathlib import Path

from .config import UPLOAD_SUBDIR

_BACKEND_DIR = Path(__file__).resolve().parent.parent


def ensure_upload_dir() -> Path:
    p = _BACKEND_DIR / UPLOAD_SUBDIR
    p.mkdir(parents=True, exist_ok=True)
    return p
