"""Risk classification and threshold rules."""

from __future__ import annotations

from typing import Any

LABELS = {
    "hemoglobin": "Hemoglobin",
    "sugar": "Blood Glucose",
    "cholesterol": "Cholesterol",
    "platelets": "Platelets",
    "bp": "Blood Pressure",
    "creatinine": "Creatinine",
    "alt": "ALT",
    "ast": "AST",
    "tsh": "TSH",
    "hba1c": "HbA1c",
    "hdl": "HDL",
    "ldl": "LDL",
    "triglycerides": "Triglycerides",
    "vitamin_d": "Vitamin D",
    "vitamin_b12": "Vitamin B12",
}


def _parse_bp(bp: str | None) -> tuple[int | None, int | None]:
    if not bp or "/" not in str(bp):
        return None, None
    parts = str(bp).split("/")
    try:
        return int(parts[0]), int(parts[1])
    except (ValueError, IndexError):
        return None, None


def classify_metric(key: str, value: Any) -> str:
    """Return green | yellow | red for a single metric."""
    if value is None:
        return "green"

    if key == "bp":
        sys, dia = _parse_bp(str(value))
        if sys is None:
            return "green"
        if sys >= 180 or dia and dia >= 120:
            return "red"
        if sys >= 140 or (dia and dia >= 90):
            return "yellow"
        return "green"

    try:
        v = float(value)
    except (TypeError, ValueError):
        return "green"

    rules: dict[str, tuple[tuple[float, float], tuple[float, float]]] = {
        # (critical_low, critical_high), (warn_low, warn_high)
        "hemoglobin": ((8, 20), (10, 17)),
        "sugar": ((50, 300), (70, 180)),
        "cholesterol": ((0, 300), (0, 200)),
        "platelets": ((50000, 1000000), (150000, 450000)),
        "creatinine": ((0, 3.0), (0.6, 1.3)),
        "alt": ((0, 200), (0, 40)),
        "ast": ((0, 200), (0, 40)),
        "tsh": ((0, 10), (0.4, 4.5)),
        "hba1c": ((0, 9), (0, 5.7)),
        "ldl": ((0, 190), (0, 100)),
        "hdl": ((20, 0), (40, 999)),
        "triglycerides": ((0, 500), (0, 150)),
        "vitamin_d": ((10, 100), (20, 50)),
    }

    if key not in rules:
        return "green"

    crit, warn = rules[key]
    lo_c, hi_c = crit
    lo_w, hi_w = warn

    if v <= lo_c or v >= hi_c:
        return "red"
    if v < lo_w or v > hi_w:
        return "yellow"
    return "green"


def overall_risk(metrics: dict[str, Any]) -> str:
    levels = []
    for k, v in metrics.items():
        if k.startswith("_"):
            continue
        levels.append(classify_metric(k, v))
    if "red" in levels:
        return "red"
    if "yellow" in levels:
        return "yellow"
    return "green"


def risk_recommendations(metrics: dict[str, Any], risk: str) -> list[str]:
    recs: list[str] = []
    if classify_metric("sugar", metrics.get("sugar")) in ("yellow", "red"):
        recs.append("Monitor blood glucose closely and follow your diabetes care plan.")
    if classify_metric("cholesterol", metrics.get("cholesterol")) in ("yellow", "red"):
        recs.append("Discuss lipid management and diet with your clinician.")
    if classify_metric("bp", metrics.get("bp")) in ("yellow", "red"):
        recs.append("Track blood pressure daily; seek urgent care if symptoms worsen.")
    if classify_metric("hemoglobin", metrics.get("hemoglobin")) == "red":
        recs.append("Low hemoglobin detected — schedule a follow-up blood test soon.")
    if risk == "red":
        recs.append("Critical values detected. Emergency contacts may have been notified.")
    if not recs:
        recs.append("Continue routine monitoring and medication adherence.")
    return recs[:6]


def critical_messages(metrics: dict[str, Any], patient_name: str = "Patient") -> list[str]:
    msgs: list[str] = []
    sugar = metrics.get("sugar")
    if sugar is not None:
        try:
            if float(sugar) > 300:
                msgs.append(f"Emergency Alert: {patient_name} glucose level critically high ({sugar} mg/dL).")
        except (TypeError, ValueError):
            pass
    sys, _ = _parse_bp(metrics.get("bp"))
    if sys is not None and sys >= 180:
        msgs.append(f"Emergency Alert: {patient_name} blood pressure critically high ({sys} mmHg systolic).")
    hb = metrics.get("hemoglobin")
    if hb is not None:
        try:
            if float(hb) < 8:
                msgs.append(f"High Risk Alert: {patient_name} hemoglobin critically low ({hb} g/dL).")
        except (TypeError, ValueError):
            pass
    return msgs
