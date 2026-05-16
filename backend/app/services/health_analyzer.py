"""Compare reports, detect trends, generate AI summaries."""

from __future__ import annotations

import json
from typing import Any

import httpx

from ..config import GEMINI_API_KEY, OPENAI_API_KEY
from .health_risk import LABELS, classify_metric


def _metric_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def compare_metrics(
    current: dict[str, Any],
    previous: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    prev = previous or {}
    comparisons: list[dict[str, Any]] = []
    keys = {k for k in current if not k.startswith("_")} | {k for k in prev if not k.startswith("_")}

    for key in sorted(keys):
        if key == "bp":
            cur_s = current.get("bp")
            prev_s = prev.get("bp")
            status = "stable"
            if prev_s and cur_s and prev_s != cur_s:
                status = "changed"
            comparisons.append(
                {
                    "key": key,
                    "label": LABELS.get(key, key.replace("_", " ").title()),
                    "previous": prev_s,
                    "current": cur_s,
                    "unit": "mmHg",
                    "change_percent": None,
                    "status": status,
                    "risk": classify_metric(key, cur_s),
                }
            )
            continue

        cur_v = _metric_float(current.get(key))
        prev_v = _metric_float(prev.get(key))
        if cur_v is None and prev_v is None:
            continue

        change_pct = None
        status = "stable"
        if prev_v is not None and cur_v is not None and prev_v != 0:
            change_pct = round(((cur_v - prev_v) / prev_v) * 100, 1)
            if abs(change_pct) < 3:
                status = "stable"
            elif change_pct < 0:
                status = "improved" if key in ("sugar", "cholesterol", "ldl", "triglycerides", "creatinine", "alt", "ast", "hba1c") else "worse"
            else:
                status = "worse" if key in ("sugar", "cholesterol", "ldl", "triglycerides", "creatinine", "alt", "ast", "hba1c") else "improved"
            # invert for hemoglobin, platelets, hdl, vitamin_d
            if key in ("hemoglobin", "platelets", "hdl", "vitamin_d", "vitamin_b12"):
                if change_pct > 3:
                    status = "improved"
                elif change_pct < -3:
                    status = "worse"

        comparisons.append(
            {
                "key": key,
                "label": LABELS.get(key, key.replace("_", " ").title()),
                "previous": prev_v,
                "current": cur_v,
                "unit": (current.get("_units") or {}).get(key, ""),
                "change_percent": change_pct,
                "status": status,
                "risk": classify_metric(key, cur_v),
            }
        )
    return comparisons


def rule_based_summary(comparisons: list[dict[str, Any]], risk: str) -> str:
    parts: list[str] = []
    for c in comparisons:
        if c.get("status") == "stable" or c.get("current") is None:
            continue
        label = c.get("label", c.get("key", ""))
        prev, cur = c.get("previous"), c.get("current")
        pct = c.get("change_percent")
        if pct is not None:
            parts.append(f"{label} {c['status']} ({pct:+.1f}% from {prev} to {cur}).")
        else:
            parts.append(f"{label} {c['status']} (now {cur}).")

    if not parts:
        base = "Overall metrics appear stable compared to the previous report."
    else:
        base = " ".join(parts[:4])

    if risk == "red":
        base += " Critical abnormalities require immediate medical attention."
    elif risk == "yellow":
        base += " Some values need monitoring and lifestyle or medication review."
    else:
        base += " Continue regular follow-ups and medication adherence."

    return base.strip()


def generate_ai_summary(
    comparisons: list[dict[str, Any]],
    metrics: dict[str, Any],
    risk: str,
) -> str:
    fallback = rule_based_summary(comparisons, risk)
    payload = {
        "metrics": {k: v for k, v in metrics.items() if not str(k).startswith("_")},
        "comparisons": comparisons,
        "risk_level": risk,
    }
    prompt = (
        "You are a clinical assistant. Write a 2-3 sentence patient-friendly health summary "
        "based on lab trends. Mention improvements and concerns. Do not diagnose.\n"
        f"Data: {json.dumps(payload)[:4000]}"
    )

    if OPENAI_API_KEY:
        try:
            r = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {OPENAI_API_KEY}"},
                json={
                    "model": "gpt-4o-mini",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.3,
                    "max_tokens": 220,
                },
                timeout=40.0,
            )
            if r.is_success:
                return r.json()["choices"][0]["message"]["content"].strip() or fallback
        except Exception:
            pass

    if GEMINI_API_KEY:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"
            r = httpx.post(
                url,
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=40.0,
            )
            if r.is_success:
                cands = r.json().get("candidates") or []
                if cands:
                    parts = cands[0].get("content", {}).get("parts") or []
                    if parts:
                        return parts[0].get("text", "").strip() or fallback
        except Exception:
            pass

    return fallback


def compute_overall_trend(comparisons: list[dict[str, Any]]) -> dict[str, Any]:
    """Summarize whether labs improved, worsened, or stayed stable vs the previous report."""
    improved = sum(1 for c in comparisons if c.get("status") == "improved")
    worse = sum(1 for c in comparisons if c.get("status") == "worse")
    stable = sum(1 for c in comparisons if c.get("status") == "stable")
    compared = improved + worse + stable

    if compared == 0:
        return {
            "verdict": "unknown",
            "headline": "Upload another blood test later to compare trends over time.",
            "detail": "This is your first analyzed report, or no comparable metrics were found.",
            "improved_count": 0,
            "worsened_count": 0,
            "stable_count": 0,
        }

    if improved == 0 and worse == 0:
        return {
            "verdict": "stable",
            "headline": "Overall your results look stable compared to your previous report.",
            "detail": f"{stable} marker(s) unchanged within normal variation.",
            "improved_count": 0,
            "worsened_count": 0,
            "stable_count": stable,
        }

    if improved > worse:
        verdict = "improving"
        headline = (
            f"Overall improvement seen — {improved} lab marker(s) improved "
            f"and {worse} worsened compared with your last report."
        )
    elif worse > improved:
        verdict = "worsening"
        headline = (
            f"Your situation may be worsening — {worse} lab marker(s) worsened "
            f"and only {improved} improved vs your last report."
        )
    else:
        verdict = "mixed"
        headline = (
            f"Mixed trends — {improved} improved and {worse} worsened. "
            "Please review with your clinician."
        )

    return {
        "verdict": verdict,
        "headline": headline,
        "detail": summary_highlights(comparisons),
        "improved_count": improved,
        "worsened_count": worse,
        "stable_count": stable,
    }


def summary_highlights(comparisons: list[dict[str, Any]], limit: int = 4) -> str:
    parts: list[str] = []
    for c in comparisons:
        if c.get("status") not in ("improved", "worse"):
            continue
        label = c.get("label", c.get("key", ""))
        prev, cur = c.get("previous"), c.get("current")
        pct = c.get("change_percent")
        if pct is not None:
            parts.append(f"{label}: {prev} → {cur} ({pct:+.1f}%, {c['status']})")
        else:
            parts.append(f"{label}: now {cur} ({c['status']})")
        if len(parts) >= limit:
            break
    return "; ".join(parts) if parts else "See full comparison in mediTrack."


def build_care_team_trend_message(
    patient_name: str,
    *,
    trend: dict[str, Any],
    ai_summary: str,
    report_title: str = "Lab report",
) -> str:
    labels = {
        "improving": "IMPROVEMENT DETECTED",
        "worsening": "POSSIBLE WORSENING — please review",
        "stable": "STABLE — no major change",
        "mixed": "MIXED LAB TRENDS — review advised",
        "unknown": "NEW LAB REPORT UPLOADED",
    }
    verdict = trend.get("verdict", "unknown")
    header = f"mediTrack Health — {patient_name}: {labels.get(verdict, 'Lab update')}"
    lines = [
        header,
        f"Report: {report_title}",
        trend.get("headline", ""),
    ]
    detail = trend.get("detail")
    if detail:
        lines.append(f"Key changes: {detail}")
    if ai_summary:
        lines.append(f"AI summary: {ai_summary[:600]}")
    lines.append("Sent automatically from mediTrack lab trend analysis.")
    return "\n".join(line for line in lines if line).strip()


def medicine_effectiveness(
    comparisons: list[dict[str, Any]],
    dose_adherence_pct: float | None,
) -> dict[str, Any]:
    improved = sum(1 for c in comparisons if c.get("status") == "improved")
    worse = sum(1 for c in comparisons if c.get("status") == "worse")
    adherence = dose_adherence_pct if dose_adherence_pct is not None else None

    if improved > worse:
        statement = "Medicine appears to be effectively supporting recovery based on improving lab trends."
        effective = True
    elif worse > improved and adherence is not None and adherence >= 70:
        statement = "Condition may be worsening despite reasonable medication adherence — consult your doctor."
        effective = False
    elif worse > improved:
        statement = "Some markers are worsening; review adherence and treatment plan with your clinician."
        effective = False
    else:
        statement = "Lab trends are stable; continue current regimen unless your doctor advises changes."
        effective = None

    return {
        "statement": statement,
        "improved_count": improved,
        "worsened_count": worse,
        "adherence_percent": adherence,
        "effectively_controlling": effective,
    }
