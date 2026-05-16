"""Routine workspace HTTP API — medicines, progress, alarm audit, SMS hooks (isolated router)."""

from __future__ import annotations

import json
import re
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from ..database import get_session
from ..models import Completion, RoutineAlarmEvent, RoutineMedication
from ..routine_workspace_schemas import (
    RoutineAlarmEventIn,
    RoutineCaretakerMissedIn,
    RoutineDayStatusOut,
    RoutineDayStatusRow,
    RoutineMedicineCreate,
    RoutineMedicineOut,
    RoutineMedicineUpdate,
    RoutineProgressDay,
    RoutineProgressOut,
    RoutineSmsOut,
    RoutineSmsSend,
)
from ..services.routine_notify import send_sms_twilio

router = APIRouter(prefix="/routine-workspace", tags=["routine-workspace"])

ALLOWED_DISEASES = frozenset({"Diabetes", "BP", "Asthma"})
PATIENT_ID = 1


def _js_weekday(d: date) -> int:
    """Python Mon=0..Sun=6 → JavaScript Sun=0..Sat=6 (matches frontend weekday bits)."""
    return (d.weekday() + 1) % 7


def _parse_weekdays(raw: str) -> list[int]:
    try:
        data = json.loads(raw or "[]")
    except json.JSONDecodeError:
        return list(range(7))
    if not isinstance(data, list):
        return list(range(7))
    out = sorted({int(x) for x in data if isinstance(x, int) and 0 <= x <= 6})
    return out if out else list(range(7))


def _dump_weekdays(days: list[int]) -> str:
    norm = sorted({int(x) for x in days if 0 <= int(x) <= 6})
    if not norm:
        norm = list(range(7))
    return json.dumps(norm)


def _parse_ampm_to_minutes(s: str) -> int | None:
    m = re.match(r"^(\d{1,2}):(\d{2})\s*(AM|PM)$", (s or "").strip(), re.IGNORECASE)
    if not m:
        return None
    h = int(m.group(1))
    mins = int(m.group(2))
    ap = m.group(3).upper()
    if ap == "PM" and h != 12:
        h += 12
    if ap == "AM" and h == 12:
        h = 0
    return h * 60 + mins


def _meds_for_date(session: Session, disease: str, d: date) -> list[RoutineMedication]:
    js = _js_weekday(d)
    rows = session.exec(
        select(RoutineMedication).where(
            RoutineMedication.patient_id == PATIENT_ID,
            RoutineMedication.disease == disease,
        )
    ).all()
    out: list[RoutineMedication] = []
    for r in rows:
        if js in _parse_weekdays(r.weekdays_json):
            out.append(r)
    return out


def _task_key(disease: str, med_id: int) -> str:
    return f"{disease}-c-{med_id}"


def _is_taken(session: Session, date_key: str, disease: str, med_id: int) -> bool:
    tk = _task_key(disease, med_id)
    row = session.exec(
        select(Completion).where(Completion.date_key == date_key, Completion.task_key == tk)
    ).first()
    return row is not None


def _row_to_out(m: RoutineMedication) -> RoutineMedicineOut:
    return RoutineMedicineOut(
        id=m.id,
        patient_id=m.patient_id,
        disease=m.disease,
        name=m.name,
        dosage=m.dosage or "",
        time_ampm=m.time_ampm,
        weekdays=_parse_weekdays(m.weekdays_json),
    )


@router.get("/medicines", response_model=list[RoutineMedicineOut])
def list_medicines(
    disease: str = Query(..., min_length=1, max_length=32),
    session: Session = Depends(get_session),
):
    if disease not in ALLOWED_DISEASES:
        raise HTTPException(400, detail="invalid disease")
    rows = list(
        session.exec(
            select(RoutineMedication).where(
                RoutineMedication.patient_id == PATIENT_ID,
                RoutineMedication.disease == disease,
            )
        ).all()
    )
    rows.sort(key=lambda r: r.id or 0)
    return [_row_to_out(r) for r in rows]


@router.post("/medicines", response_model=RoutineMedicineOut)
def create_medicine(body: RoutineMedicineCreate, session: Session = Depends(get_session)):
    if body.disease not in ALLOWED_DISEASES:
        raise HTTPException(400, detail="invalid disease")
    if _parse_ampm_to_minutes(body.time_ampm) is None:
        raise HTTPException(400, detail="time_ampm must look like 9:00 AM")
    now = datetime.now(timezone.utc)
    row = RoutineMedication(
        patient_id=PATIENT_ID,
        disease=body.disease,
        name=body.name.strip(),
        dosage=(body.dosage or "").strip(),
        time_ampm=body.time_ampm.strip(),
        weekdays_json=_dump_weekdays(body.weekdays),
        created_at=now,
        updated_at=now,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return _row_to_out(row)


@router.put("/medicines/{med_id}", response_model=RoutineMedicineOut)
def update_medicine(
    med_id: int,
    body: RoutineMedicineUpdate,
    session: Session = Depends(get_session),
):
    row = session.get(RoutineMedication, med_id)
    if row is None or row.patient_id != PATIENT_ID:
        raise HTTPException(404, detail="not found")
    data = body.model_dump(exclude_unset=True)
    if "name" in data and data["name"] is not None:
        row.name = str(data["name"]).strip()
    if "dosage" in data and data["dosage"] is not None:
        row.dosage = str(data["dosage"]).strip()
    if "time_ampm" in data and data["time_ampm"] is not None:
        if _parse_ampm_to_minutes(data["time_ampm"]) is None:
            raise HTTPException(400, detail="time_ampm must look like 9:00 AM")
        row.time_ampm = str(data["time_ampm"]).strip()
    if "weekdays" in data and data["weekdays"] is not None:
        row.weekdays_json = _dump_weekdays(list(data["weekdays"]))
    row.updated_at = datetime.now(timezone.utc)
    session.add(row)
    session.commit()
    session.refresh(row)
    return _row_to_out(row)


@router.delete("/medicines/{med_id}")
def delete_medicine(med_id: int, session: Session = Depends(get_session)):
    row = session.get(RoutineMedication, med_id)
    if row is None or row.patient_id != PATIENT_ID:
        raise HTTPException(404, detail="not found")
    session.delete(row)
    session.commit()
    return {"ok": True}


@router.post("/alarm-events")
def log_alarm_event(body: RoutineAlarmEventIn, session: Session = Depends(get_session)):
    ev = RoutineAlarmEvent(
        patient_id=PATIENT_ID,
        medication_id=body.medication_id,
        action=body.action,
        detail=body.detail[:400],
        created_at=datetime.now(timezone.utc),
    )
    session.add(ev)
    session.commit()
    return {"ok": True}


@router.post("/notifications/sms", response_model=RoutineSmsOut)
def send_test_sms(body: RoutineSmsSend, session: Session = Depends(get_session)):  # noqa: ARG001
    result = send_sms_twilio(body.to_e164.strip(), body.body)
    if not result.get("ok"):
        return RoutineSmsOut(ok=False, message=str(result.get("error", result)))
    return RoutineSmsOut(ok=True, message=str(result.get("sid", "sent")))


@router.post("/notifications/caretaker-missed", response_model=RoutineSmsOut)
def caretaker_missed_sms(body: RoutineCaretakerMissedIn, session: Session = Depends(get_session)):  # noqa: ARG001
    text = (
        f"[mediTrack] Missed dose alert: {body.patient_label} did not confirm "
        f"{body.medicine_name} (scheduled {body.scheduled_time})."
    )
    result = send_sms_twilio(body.caretaker_phone_e164.strip(), text)
    if not result.get("ok"):
        return RoutineSmsOut(ok=False, message=str(result.get("error", result)))
    return RoutineSmsOut(ok=True, message=str(result.get("sid", "sent")))


@router.get("/day-status", response_model=RoutineDayStatusOut)
def day_status(
    disease: str = Query(...),
    date_key: str = Query(..., min_length=10, max_length=10, description="YYYY-MM-DD (client local day)"),
    client_today: str = Query(..., min_length=10, max_length=10),
    now_minutes: int = Query(..., ge=0, le=24 * 60),
    session: Session = Depends(get_session),
):
    if disease not in ALLOWED_DISEASES:
        raise HTTPException(400, detail="invalid disease")
    try:
        d = date.fromisoformat(date_key)
    except ValueError as exc:
        raise HTTPException(400, detail="bad date_key") from exc
    meds = _meds_for_date(session, disease, d)
    rows: list[RoutineDayStatusRow] = []
    for m in meds:
        taken = _is_taken(session, date_key, disease, m.id)
        if taken:
            status = "taken"
        else:
            slot = _parse_ampm_to_minutes(m.time_ampm)
            if date_key < client_today:
                status = "missed"
            elif date_key > client_today:
                status = "pending"
            elif slot is None:
                status = "pending"
            elif now_minutes > slot + 25:
                status = "missed"
            else:
                status = "pending"
        rows.append(
            RoutineDayStatusRow(
                medication_id=m.id,
                name=m.name,
                dosage=m.dosage or "",
                time_ampm=m.time_ampm,
                status=status,  # type: ignore[arg-type]
            )
        )
    return RoutineDayStatusOut(date=date_key, disease=disease, rows=rows)


@router.get("/progress", response_model=RoutineProgressOut)
def progress(
    disease: str = Query(...),
    days: int = Query(7, ge=1, le=31),
    anchor: str = Query(..., min_length=10, max_length=10, description="YYYY-MM-DD end date (usually client today)"),
    session: Session = Depends(get_session),
):
    if disease not in ALLOWED_DISEASES:
        raise HTTPException(400, detail="invalid disease")
    try:
        end = date.fromisoformat(anchor)
    except ValueError as exc:
        raise HTTPException(400, detail="bad anchor") from exc
    out_days: list[RoutineProgressDay] = []
    total_sched = 0
    total_taken = 0
    for offset in range(days - 1, -1, -1):
        d = end - timedelta(days=offset)
        dk = d.isoformat()
        meds = _meds_for_date(session, disease, d)
        sched = len(meds)
        taken_ct = sum(1 for m in meds if _is_taken(session, dk, disease, m.id))
        missed_ct = max(0, sched - taken_ct)
        out_days.append(
            RoutineProgressDay(date=dk, taken=taken_ct, scheduled=sched, missed=missed_ct)
        )
        total_sched += sched
        total_taken += taken_ct
    weekly = round(100.0 * total_taken / total_sched, 1) if total_sched else 0.0
    return RoutineProgressOut(disease=disease, days=out_days, weekly_completion_pct=weekly)
