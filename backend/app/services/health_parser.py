"""Parse medical parameters from OCR / PDF text."""

from __future__ import annotations

import re
from typing import Any

# label patterns -> canonical key
_METRIC_PATTERNS: list[tuple[str, str, re.Pattern[str]]] = [
    ("hemoglobin", "g/dL", re.compile(r"hemoglobin|hb\s*(?:level)?|hgb", re.I)),
    ("sugar", "mg/dL", re.compile(r"(?:blood\s*)?glucose|blood\s*sugar|fasting\s*glucose|fbs|ppbs|hba1c", re.I)),
    ("cholesterol", "mg/dL", re.compile(r"total\s*cholesterol|cholesterol\s*\(total\)|serum\s*cholesterol", re.I)),
    ("hdl", "mg/dL", re.compile(r"\bhdl\b|hdl\s*cholesterol", re.I)),
    ("ldl", "mg/dL", re.compile(r"\bldl\b|ldl\s*cholesterol", re.I)),
    ("triglycerides", "mg/dL", re.compile(r"triglyceride|tg\b", re.I)),
    ("platelets", "/µL", re.compile(r"platelet|plt\b", re.I)),
    ("wbc", "/µL", re.compile(r"wbc|white\s*blood\s*cell|leukocyte", re.I)),
    ("creatinine", "mg/dL", re.compile(r"creatinine|serum\s*creatinine", re.I)),
    ("urea", "mg/dL", re.compile(r"\burea\b|blood\s*urea|bun", re.I)),
    ("alt", "U/L", re.compile(r"\balt\b|sgpt|alanine", re.I)),
    ("ast", "U/L", re.compile(r"\bast\b|sgot|aspartate", re.I)),
    ("tsh", "mIU/L", re.compile(r"\btsh\b|thyroid\s*stimulating", re.I)),
    ("t3", "ng/dL", re.compile(r"\bt3\b|triiodothyronine", re.I)),
    ("t4", "µg/dL", re.compile(r"\bt4\b|thyroxine", re.I)),
    ("vitamin_d", "ng/mL", re.compile(r"vitamin\s*d|25\s*\(?oh\)?\s*d", re.I)),
    ("vitamin_b12", "pg/mL", re.compile(r"vitamin\s*b\s*12|b12|cobalamin", re.I)),
    ("hba1c", "%", re.compile(r"hba1c|glycated\s*hemoglobin|a1c", re.I)),
]

_BP_PATTERN = re.compile(
    r"(?:blood\s*pressure|bp)\s*[:\-]?\s*(\d{2,3})\s*/\s*(\d{2,3})",
    re.I,
)
_NUM_AFTER = re.compile(r"(\d+(?:\.\d+)?)\s*(?:mg/dl|mg/dL|g/dl|g/dL|mmol|%|U/L|u/l|/µL|/ul|pg/ml|ng/ml)?", re.I)


def _normalize_line(line: str) -> str:
    return re.sub(r"\s+", " ", line.strip())


def _extract_number_near(text: str, start: int, window: int = 80) -> float | None:
    snippet = text[start : start + window]
    m = _NUM_AFTER.search(snippet)
    if not m:
        return None
    try:
        return float(m.group(1))
    except ValueError:
        return None


def parse_medical_metrics(text: str) -> dict[str, Any]:
    """Return structured metrics from noisy OCR text."""
    if not text or not text.strip():
        return {}

    clean = text.replace("\r", "\n")
    lines = [_normalize_line(ln) for ln in clean.split("\n") if ln.strip()]
    joined = "\n".join(lines)
    metrics: dict[str, Any] = {}

    for key, unit, pattern in _METRIC_PATTERNS:
        if key in metrics:
            continue
        for i, line in enumerate(lines):
            if not pattern.search(line):
                continue
            val = _extract_number_near(line, pattern.search(line).start() if pattern.search(line) else 0)
            if val is None and i + 1 < len(lines):
                val = _extract_number_near(lines[i + 1], 0)
            if val is not None:
                metrics[key] = val
                metrics.setdefault("_units", {})[key] = unit
                break
        if key not in metrics:
            m = pattern.search(joined)
            if m:
                val = _extract_number_near(joined, m.end())
                if val is not None:
                    metrics[key] = val
                    metrics.setdefault("_units", {})[key] = unit

    bp = _BP_PATTERN.search(joined)
    if bp:
        metrics["bp"] = f"{bp.group(1)}/{bp.group(2)}"
        metrics.setdefault("_units", {})["bp"] = "mmHg"

    return metrics
