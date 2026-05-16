"""AI-inspired health score from lab metrics and trends."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from .health_risk import classify_metric, overall_risk


def compute_health_score(
    metrics: dict[str, Any],
    comparisons: list[dict[str, Any]],
    adherence_pct: float | None = None,
) -> dict[str, Any]:
    base = 85.0
    penalties = 0.0
    rewards = 0.0
    breakdown: dict[str, Any] = {"base": base, "penalties": [], "rewards": []}

    for key, val in metrics.items():
        if str(key).startswith("_"):
            continue
        risk = classify_metric(key, val)
        if risk == "red":
            penalties += 18
            breakdown["penalties"].append({"key": key, "points": 18, "reason": "critical"})
        elif risk == "yellow":
            penalties += 8
            breakdown["penalties"].append({"key": key, "points": 8, "reason": "moderate"})

    for c in comparisons:
        if c.get("status") == "improved":
            rewards += 3
            breakdown["rewards"].append({"key": c.get("key"), "points": 3})
        elif c.get("status") == "worse":
            penalties += 5
            breakdown["penalties"].append({"key": c.get("key"), "points": 5, "reason": "worsening trend"})

    if adherence_pct is not None:
        if adherence_pct >= 85:
            rewards += 5
            breakdown["rewards"].append({"key": "adherence", "points": 5})
        elif adherence_pct < 50:
            penalties += 10
            breakdown["penalties"].append({"key": "adherence", "points": 10, "reason": "low adherence"})

    score = max(0.0, min(100.0, round(base - penalties + rewards, 1)))
    risk_level = overall_risk(metrics)
    risk_percent = {"green": 12.0, "yellow": 42.0, "red": 78.0}.get(risk_level, 20.0)

    return {
        "score": score,
        "risk_percent": risk_percent,
        "breakdown": breakdown,
        "risk_level": risk_level,
    }


def weekly_delta(
    current_score: float,
    prior_scores: list[tuple[datetime, float]],
) -> float:
    if not prior_scores:
        return 0.0
    cutoff = datetime.now(timezone.utc) - timedelta(days=7)
    week_ago = None
    for dt, sc in sorted(prior_scores, key=lambda x: x[0]):
        if dt <= cutoff:
            week_ago = sc
    if week_ago is None:
        week_ago = prior_scores[0][1]
    return round(current_score - week_ago, 1)
