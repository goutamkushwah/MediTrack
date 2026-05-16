"""Dispatch health emergency alerts via SMS, email, in-app."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

import httpx
from sqlmodel import Session, select

from ..config import EMAILJS_PRIVATE_KEY, EMAILJS_PUBLIC_KEY, EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID
from ..models import InAppAlert, User
from ..health_models import HealthAlertLog, HealthEmergencyContact
from .routine_notify import send_sms_twilio


def _send_emailjs(to_email: str, subject: str, message: str) -> dict[str, Any]:
    if not (EMAILJS_PUBLIC_KEY and EMAILJS_SERVICE_ID and EMAILJS_TEMPLATE_ID):
        return {"ok": False, "error": "emailjs_not_configured"}
    try:
        payload = {
            "service_id": EMAILJS_SERVICE_ID,
            "template_id": EMAILJS_TEMPLATE_ID,
            "user_id": EMAILJS_PUBLIC_KEY,
            "template_params": {
                "to_email": to_email,
                "subject": subject[:200],
                "message": message[:1500],
            },
        }
        if EMAILJS_PRIVATE_KEY:
            payload["accessToken"] = EMAILJS_PRIVATE_KEY
        r = httpx.post(
            "https://api.emailjs.com/api/v1.0/email/send",
            json=payload,
            timeout=20.0,
        )
        return {"ok": r.is_success, "status_code": r.status_code}
    except Exception as exc:
        return {"ok": False, "error": type(exc).__name__}


def _whatsapp_stub(phone: str, message: str) -> dict[str, Any]:
    """Placeholder for WhatsApp Business API — logs intent when not configured."""
    return {"ok": False, "error": "whatsapp_not_configured", "phone": phone[-4:], "preview": message[:80]}


def dispatch_health_alerts(
    session: Session,
    *,
    patient: User,
    report_id: int | None,
    messages: list[str],
    severity: str = "critical",
) -> dict[str, Any]:
    if not messages:
        return {"sent": [], "channels": {}}

    uid = patient.id or 0
    pname = (patient.full_name or patient.email or "Patient").strip()
    contacts = session.exec(
        select(HealthEmergencyContact).where(HealthEmergencyContact.patient_user_id == uid)
    ).all()

    channel_results: dict[str, list[dict[str, Any]]] = {"sms": [], "email": [], "whatsapp": [], "in_app": []}
    sent_labels: list[str] = []

    for msg in messages:
        # In-app: patient + all doctors
        session.add(
            InAppAlert(
                user_id=uid,
                source_user_id=None,
                severity=severity[:16],
                category="system",
                title="Health monitoring alert",
                body=msg[:2000],
                read_at=None,
                created_at=datetime.now(timezone.utc),
            )
        )
        doctors = session.exec(
            select(User).where(User.role == "doctor", User.is_suspended == False)  # noqa: E712
        ).all()
        for d in doctors:
            if d.id is None:
                continue
            session.add(
                InAppAlert(
                    user_id=d.id,
                    source_user_id=uid,
                    severity=severity[:16],
                    category="system",
                    title=f"Health alert — {pname}",
                    body=msg[:2000],
                    read_at=None,
                    created_at=datetime.now(timezone.utc),
                )
            )
        channel_results["in_app"].append({"ok": True})

        for c in contacts:
            if c.notify_sms and c.phone.strip():
                to = c.phone.strip()
                if not to.startswith("+"):
                    to = f"+91{to}" if len(to) == 10 else to
                res = send_sms_twilio(to, msg)
                channel_results["sms"].append({"contact": c.name, **res})
                if res.get("ok"):
                    sent_labels.append(f"sms:{c.name}")

            if c.notify_email and c.email.strip():
                res = _send_emailjs(c.email.strip(), "MediTrack Health Alert", msg)
                channel_results["email"].append({"contact": c.name, **res})
                if res.get("ok"):
                    sent_labels.append(f"email:{c.name}")

            if c.notify_whatsapp and c.phone.strip():
                res = _whatsapp_stub(c.phone.strip(), msg)
                channel_results["whatsapp"].append({"contact": c.name, **res})

    session.add(
        HealthAlertLog(
            patient_user_id=uid,
            report_id=report_id,
            severity=severity,
            message=messages[0][:1000],
            channels_json=json.dumps(channel_results)[:2000],
            created_at=datetime.now(timezone.utc),
        )
    )

    return {"sent": sent_labels, "channels": channel_results}


def dispatch_trend_report_to_care_team(
    session: Session,
    *,
    patient: User,
    report_id: int | None,
    message: str,
    trend_verdict: str,
    risk_level: str = "green",
) -> dict[str, Any]:
    """Notify assigned doctors and family emergency contacts about lab trend analysis."""
    if trend_verdict == "worsening" or risk_level == "red":
        severity = "critical" if risk_level == "red" else "warning"
    elif trend_verdict in ("improving", "stable"):
        severity = "info"
    else:
        severity = "info"
    return dispatch_health_alerts(
        session,
        patient=patient,
        report_id=report_id,
        messages=[message],
        severity=severity,
    )
