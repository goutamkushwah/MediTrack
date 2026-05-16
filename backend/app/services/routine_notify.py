"""SMS helpers for Routine workspace only (Twilio primary; Fast2SMS optional)."""

from __future__ import annotations

from typing import Any

import httpx

from ..config import (
    FAST2SMS_API_KEY,
    FAST2SMS_DLT_TEMPLATE_ID,
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER,
)


def send_sms_twilio(to_e164: str, body: str) -> dict[str, Any]:
    if not (TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER):
        return {"ok": False, "error": "twilio_not_configured"}
    try:
        from twilio.rest import Client
    except ImportError:
        return {"ok": False, "error": "twilio_sdk_missing", "hint": "pip install twilio"}

    client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
    msg = client.messages.create(body=body[:800], from_=TWILIO_FROM_NUMBER, to=to_e164)
    return {"ok": True, "sid": msg.sid}


def send_sms_fast2sms(to_local: str, message: str, template_id: str | None) -> dict[str, Any]:
    """
    Fast2SMS (India) — set FAST2SMS_API_KEY and usually DLT template id.
    `to_local` is typically 10-digit Indian mobile without country code.
    """
    if not FAST2SMS_API_KEY:
        return {"ok": False, "error": "fast2sms_not_configured"}
    tid = template_id or FAST2SMS_DLT_TEMPLATE_ID
    if not tid:
        return {"ok": False, "error": "fast2sms_template_missing"}
    # Documented flow varies by product; this is a minimal JSON POST placeholder.
    url = "https://www.fast2sms.com/dev/bulkV2"
    headers = {"authorization": FAST2SMS_API_KEY, "Content-Type": "application/json"}
    payload = {
        "route": "dlt",
        "sender_id": "FSTSMS",
        "message": tid,
        "variables_values": message[:500],
        "numbers": to_local.replace("+91", "").replace(" ", "")[-10:],
    }
    try:
        r = httpx.post(url, json=payload, headers=headers, timeout=20.0)
        data = r.json() if r.headers.get("content-type", "").startswith("application/json") else {"raw": r.text}
        return {"ok": r.is_success, "status_code": r.status_code, "body": data}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": type(exc).__name__, "detail": str(exc)[:200]}
