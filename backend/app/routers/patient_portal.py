import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, PlainTextResponse
from sqlmodel import Session, col, select

from ..database import get_session
from ..deps import require_roles
from ..models import (
    CareAppointment,
    EmergencyAlert,
    MedicineReminder,
    PatientDoseLog,
    PatientReport,
    Prescription,
    User,
)
from ..schemas import (
    AppointmentCreate,
    AppointmentOut,
    DoctorDirectoryOut,
    DoseLogCreate,
    DoseLogOut,
    PrescriptionOut,
    ReminderOut,
    ReportOut,
    SOSCreate,
)
from ..upload_paths import ensure_upload_dir
from ..alert_helpers import dispatch_sos_in_app_alerts

router = APIRouter(prefix="/patient", tags=["patient"])
_patient_dep = Depends(require_roles("patient"))


@router.get("/doctors", response_model=list[DoctorDirectoryOut])
def list_doctors_for_booking(session: Session = Depends(get_session), _: User = _patient_dep):
    rows = session.exec(
        select(User).where(User.role == "doctor", User.is_suspended == False)  # noqa: E712
    ).all()
    return [
        DoctorDirectoryOut(id=u.id or 0, full_name=u.full_name, email=u.email)
        for u in rows
        if u.id is not None
    ]


def _rx_out(r: Prescription) -> PrescriptionOut:
    return PrescriptionOut(
        id=r.id or 0,
        patient_user_id=r.patient_user_id,
        doctor_user_id=r.doctor_user_id,
        medication_name=r.medication_name,
        dosage_notes=r.dosage_notes,
        created_at=r.created_at,
        updated_at=r.updated_at,
    )


def _appt_out(r: CareAppointment) -> AppointmentOut:
    return AppointmentOut(
        id=r.id or 0,
        patient_user_id=r.patient_user_id,
        doctor_user_id=r.doctor_user_id,
        starts_at=r.starts_at,
        status=r.status,
        purpose=r.purpose,
        created_at=r.created_at,
    )


def _rem_out(r: MedicineReminder) -> ReminderOut:
    return ReminderOut(
        id=r.id or 0,
        patient_user_id=r.patient_user_id,
        created_by_user_id=r.created_by_user_id,
        title=r.title,
        cadence=r.cadence,
        active=r.active,
        created_at=r.created_at,
    )


def _rep_out(r: PatientReport) -> ReportOut:
    return ReportOut(
        id=r.id or 0,
        patient_user_id=r.patient_user_id,
        uploaded_by_user_id=r.uploaded_by_user_id,
        title=r.title,
        file_name=r.file_name,
        mime_type=r.mime_type,
        created_at=r.created_at,
    )


def _dose_out(r: PatientDoseLog) -> DoseLogOut:
    return DoseLogOut(
        id=r.id or 0,
        patient_user_id=r.patient_user_id,
        date_key=r.date_key,
        task_key=r.task_key,
        taken=r.taken,
        logged_at=r.logged_at,
    )


def _safe_filename(name: str) -> str:
    base = Path(name).name
    return re.sub(r"[^a-zA-Z0-9._-]+", "_", base)[:200] or "upload.bin"


@router.get("/prescriptions", response_model=list[PrescriptionOut])
def my_rx(session: Session = Depends(get_session), me: User = _patient_dep):
    uid = me.id or 0
    rows = session.exec(
        select(Prescription).where(Prescription.patient_user_id == uid).order_by(col(Prescription.created_at).desc())
    ).all()
    return [_rx_out(r) for r in rows]


@router.get("/prescriptions/{rx_id}/download")
def download_my_rx(rx_id: int, session: Session = Depends(get_session), me: User = _patient_dep):
    row = session.get(Prescription, rx_id)
    if row is None or row.patient_user_id != me.id:
        raise HTTPException(status_code=404, detail="Prescription not found")
    text = f"{row.medication_name}\n\n{row.dosage_notes}\n"
    return PlainTextResponse(
        text,
        media_type="text/plain",
        headers={"Content-Disposition": f'attachment; filename="prescription-{rx_id}.txt"'},
    )


@router.get("/reminders", response_model=list[ReminderOut])
def my_reminders(session: Session = Depends(get_session), me: User = _patient_dep):
    uid = me.id or 0
    rows = session.exec(select(MedicineReminder).where(MedicineReminder.patient_user_id == uid)).all()
    return [_rem_out(r) for r in rows]


@router.get("/appointments", response_model=list[AppointmentOut])
def my_appts(session: Session = Depends(get_session), me: User = _patient_dep):
    uid = me.id or 0
    rows = session.exec(
        select(CareAppointment)
        .where(CareAppointment.patient_user_id == uid)
        .order_by(col(CareAppointment.starts_at).desc())
    ).all()
    return [_appt_out(r) for r in rows]


@router.post("/appointments", response_model=AppointmentOut)
def book_appt(
    body: AppointmentCreate,
    session: Session = Depends(get_session),
    me: User = _patient_dep,
):
    if body.doctor_user_id is not None:
        du = session.get(User, body.doctor_user_id)
        if du is None or (du.role or "").lower() != "doctor":
            raise HTTPException(status_code=400, detail="Invalid doctor")
    row = CareAppointment(
        patient_user_id=me.id or 0,
        doctor_user_id=body.doctor_user_id,
        starts_at=body.starts_at,
        status="pending",
        purpose=body.purpose.strip(),
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return _appt_out(row)


@router.get("/reports", response_model=list[ReportOut])
def my_reports(session: Session = Depends(get_session), me: User = _patient_dep):
    uid = me.id or 0
    rows = session.exec(
        select(PatientReport).where(PatientReport.patient_user_id == uid).order_by(col(PatientReport.created_at).desc())
    ).all()
    return [_rep_out(r) for r in rows]


@router.post("/reports", response_model=ReportOut)
async def upload_my_report(
    session: Session = Depends(get_session),
    me: User = _patient_dep,
    title: Annotated[str, Form()] = "",
    file: UploadFile = File(...),
):
    uid = me.id or 0
    safe = _safe_filename(file.filename or "report.bin")
    rel = f"{uuid.uuid4()}_{safe}"
    dest = ensure_upload_dir() / rel
    content = await file.read()
    if len(content) > 8_000_000:
        raise HTTPException(status_code=413, detail="File too large (max 8MB)")
    dest.write_bytes(content)
    row = PatientReport(
        patient_user_id=uid,
        uploaded_by_user_id=uid,
        title=(title or safe)[:200],
        file_name=safe,
        stored_rel_path=rel,
        mime_type=(file.content_type or "application/octet-stream")[:128],
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return _rep_out(row)


@router.get("/reports/{report_id}/file")
def download_my_report(report_id: int, session: Session = Depends(get_session), me: User = _patient_dep):
    row = session.get(PatientReport, report_id)
    if row is None or row.patient_user_id != me.id:
        raise HTTPException(status_code=404, detail="Report not found")
    path = ensure_upload_dir() / row.stored_rel_path
    if not path.is_file():
        raise HTTPException(status_code=404, detail="File missing on server")
    return FileResponse(path, filename=row.file_name, media_type=row.mime_type)


@router.post("/dose-logs", response_model=DoseLogOut)
def log_dose(body: DoseLogCreate, session: Session = Depends(get_session), me: User = _patient_dep):
    uid = me.id or 0
    dk = body.date_key.strip()
    if len(dk) != 10 or dk[4] != "-" or dk[7] != "-":
        raise HTTPException(status_code=400, detail="date_key must be YYYY-MM-DD")
    tk = body.task_key.strip()[:64]
    existing = session.exec(
        select(PatientDoseLog).where(
            PatientDoseLog.patient_user_id == uid,
            PatientDoseLog.date_key == dk,
            PatientDoseLog.task_key == tk,
        )
    ).first()
    now = datetime.now(timezone.utc)
    if existing:
        existing.taken = body.taken
        existing.logged_at = now
        session.add(existing)
        session.commit()
        session.refresh(existing)
        return _dose_out(existing)
    row = PatientDoseLog(patient_user_id=uid, date_key=dk, task_key=tk, taken=body.taken, logged_at=now)
    session.add(row)
    session.commit()
    session.refresh(row)
    return _dose_out(row)


@router.get("/dose-logs", response_model=list[DoseLogOut])
def list_dose_logs(limit: int = 200, session: Session = Depends(get_session), me: User = _patient_dep):
    uid = me.id or 0
    lim = max(1, min(limit, 500))
    rows = session.exec(
        select(PatientDoseLog)
        .where(PatientDoseLog.patient_user_id == uid)
        .order_by(col(PatientDoseLog.logged_at).desc())
        .limit(lim)
    ).all()
    return [_dose_out(r) for r in rows]


@router.post("/sos")
def sos(body: SOSCreate, session: Session = Depends(get_session), me: User = _patient_dep):
    row = EmergencyAlert(patient_user_id=me.id or 0, message=body.message.strip()[:500])
    session.add(row)
    dispatch_sos_in_app_alerts(session, me, body.message)
    session.commit()
    session.refresh(row)
    return {"ok": True, "id": row.id, "created_at": row.created_at}
