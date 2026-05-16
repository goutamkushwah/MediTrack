import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, PlainTextResponse
from sqlmodel import Session, col, select
from sqlalchemy import func

from ..database import get_session
from ..deps import require_roles
from ..models import (
    CareAppointment,
    EmergencyAlert,
    InAppAlert,
    MedicineReminder,
    PatientDoseLog,
    PatientReport,
    Prescription,
    User,
)
from ..schemas import (
    AppointmentCreate,
    AppointmentOut,
    AppointmentUpdate,
    DoctorPatientAlertCreate,
    DoseLogOut,
    InAppAlertOut,
    PrescriptionCreate,
    PrescriptionOut,
    PrescriptionUpdate,
    ReminderCreate,
    ReminderOut,
    ReminderUpdate,
    ReportOut,
)
from ..upload_paths import ensure_upload_dir
from ..alert_helpers import create_doctor_to_patient_alert

router = APIRouter(prefix="/doctor", tags=["doctor"])
_doctor_dep = Depends(require_roles("doctor"))


def _patient_or_404(session: Session, user_id: int) -> User:
    u = session.get(User, user_id)
    if u is None or u.is_suspended:
        raise HTTPException(status_code=404, detail="Patient not found")
    if (u.role or "").lower() != "patient":
        raise HTTPException(status_code=400, detail="Not a patient account")
    return u


@router.get("/patients")
def list_patients(
    q: str = "",
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    stmt = select(User).where(User.role == "patient", User.is_suspended == False)  # noqa: E712
    if q.strip():
        needle = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            (func.lower(User.email).like(needle)) | (func.lower(User.full_name).like(needle))
        )
    rows = session.exec(stmt.order_by(col(User.email))).all()
    return [
        {"id": r.id, "email": r.email, "full_name": r.full_name, "phone": r.phone, "created_at": r.created_at}
        for r in rows
    ]


@router.get("/patients/{patient_user_id}/summary")
def patient_summary(
    patient_user_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    p = _patient_or_404(session, patient_user_id)
    rx = session.exec(select(Prescription).where(Prescription.patient_user_id == p.id)).all()
    ap = session.exec(select(CareAppointment).where(CareAppointment.patient_user_id == p.id)).all()
    rp = session.exec(select(PatientReport).where(PatientReport.patient_user_id == p.id)).all()
    rem = session.exec(select(MedicineReminder).where(MedicineReminder.patient_user_id == p.id)).all()
    open_sos = session.exec(
        select(EmergencyAlert).where(
            EmergencyAlert.patient_user_id == p.id,
            EmergencyAlert.acknowledged_at == None,  # noqa: E711
        )
    ).all()
    return {
        "patient": {"id": p.id, "email": p.email, "full_name": p.full_name, "phone": p.phone},
        "counts": {
            "prescriptions": len(rx),
            "appointments": len(ap),
            "reports": len(rp),
            "reminders": len(rem),
            "open_emergency_alerts": len(open_sos),
        },
    }


@router.get("/patients/{patient_user_id}/prescriptions", response_model=list[PrescriptionOut])
def list_rx(
    patient_user_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    rows = session.exec(
        select(Prescription)
        .where(Prescription.patient_user_id == patient_user_id)
        .order_by(col(Prescription.created_at).desc())
    ).all()
    return [_rx_out(r) for r in rows]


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


@router.post("/patients/{patient_user_id}/prescriptions", response_model=PrescriptionOut)
def create_rx(
    patient_user_id: int,
    body: PrescriptionCreate,
    session: Session = Depends(get_session),
    doctor: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    now = datetime.now(timezone.utc)
    row = Prescription(
        patient_user_id=patient_user_id,
        doctor_user_id=doctor.id or 0,
        medication_name=body.medication_name.strip(),
        dosage_notes=body.dosage_notes.strip(),
        created_at=now,
        updated_at=now,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return _rx_out(row)


@router.put("/prescriptions/{rx_id}", response_model=PrescriptionOut)
def update_rx(
    rx_id: int,
    body: PrescriptionUpdate,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    row = session.get(Prescription, rx_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Prescription not found")
    data = body.model_dump(exclude_unset=True)
    if "medication_name" in data and data["medication_name"] is not None:
        row.medication_name = str(data["medication_name"]).strip()
    if "dosage_notes" in data and data["dosage_notes"] is not None:
        row.dosage_notes = str(data["dosage_notes"]).strip()
    row.updated_at = datetime.now(timezone.utc)
    session.add(row)
    session.commit()
    session.refresh(row)
    return _rx_out(row)


@router.get("/patients/{patient_user_id}/appointments", response_model=list[AppointmentOut])
def list_appts_doctor(
    patient_user_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    rows = session.exec(
        select(CareAppointment)
        .where(CareAppointment.patient_user_id == patient_user_id)
        .order_by(col(CareAppointment.starts_at).desc())
    ).all()
    return [_appt_out(r) for r in rows]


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


@router.post("/patients/{patient_user_id}/appointments", response_model=AppointmentOut)
def create_appt_doctor(
    patient_user_id: int,
    body: AppointmentCreate,
    session: Session = Depends(get_session),
    doctor: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    doc_id = body.doctor_user_id if body.doctor_user_id is not None else (doctor.id or 0)
    if body.doctor_user_id is not None:
        du = session.get(User, body.doctor_user_id)
        if du is None or (du.role or "").lower() != "doctor":
            raise HTTPException(status_code=400, detail="Invalid doctor_user_id")
    row = CareAppointment(
        patient_user_id=patient_user_id,
        doctor_user_id=doc_id,
        starts_at=body.starts_at,
        status="confirmed",
        purpose=body.purpose.strip(),
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return _appt_out(row)


@router.put("/appointments/{appt_id}", response_model=AppointmentOut)
def update_appt_doctor(
    appt_id: int,
    body: AppointmentUpdate,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    row = session.get(CareAppointment, appt_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Appointment not found")
    data = body.model_dump(exclude_unset=True)
    if "starts_at" in data and data["starts_at"] is not None:
        row.starts_at = data["starts_at"]
    if "status" in data and data["status"] is not None:
        row.status = str(data["status"]).strip()[:24]
    if "purpose" in data and data["purpose"] is not None:
        row.purpose = str(data["purpose"]).strip()[:800]
    if "doctor_user_id" in data:
        row.doctor_user_id = data["doctor_user_id"]
    session.add(row)
    session.commit()
    session.refresh(row)
    return _appt_out(row)


@router.get("/patients/{patient_user_id}/reminders", response_model=list[ReminderOut])
def list_rem_doctor(
    patient_user_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    rows = session.exec(
        select(MedicineReminder).where(MedicineReminder.patient_user_id == patient_user_id)
    ).all()
    return [_rem_out(r) for r in rows]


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


@router.post("/patients/{patient_user_id}/reminders", response_model=ReminderOut)
def create_rem_doctor(
    patient_user_id: int,
    body: ReminderCreate,
    session: Session = Depends(get_session),
    doctor: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    row = MedicineReminder(
        patient_user_id=patient_user_id,
        created_by_user_id=doctor.id or 0,
        title=body.title.strip(),
        cadence=body.cadence.strip(),
        active=body.active,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return _rem_out(row)


@router.put("/reminders/{rem_id}", response_model=ReminderOut)
def update_rem_doctor(
    rem_id: int,
    body: ReminderUpdate,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    row = session.get(MedicineReminder, rem_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Reminder not found")
    data = body.model_dump(exclude_unset=True)
    if "title" in data and data["title"] is not None:
        row.title = str(data["title"]).strip()
    if "cadence" in data and data["cadence"] is not None:
        row.cadence = str(data["cadence"]).strip()
    if "active" in data and data["active"] is not None:
        row.active = bool(data["active"])
    session.add(row)
    session.commit()
    session.refresh(row)
    return _rem_out(row)


def _safe_filename(name: str) -> str:
    base = Path(name).name
    return re.sub(r"[^a-zA-Z0-9._-]+", "_", base)[:200] or "upload.bin"


@router.get("/patients/{patient_user_id}/reports", response_model=list[ReportOut])
def list_reports_doctor(
    patient_user_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    rows = session.exec(
        select(PatientReport)
        .where(PatientReport.patient_user_id == patient_user_id)
        .order_by(col(PatientReport.created_at).desc())
    ).all()
    return [_rep_out(r) for r in rows]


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


@router.post("/patients/{patient_user_id}/reports", response_model=ReportOut)
async def upload_report_doctor(
    patient_user_id: int,
    session: Session = Depends(get_session),
    doctor: User = _doctor_dep,
    title: Annotated[str, Form()] = "",
    file: UploadFile = File(...),
):
    _patient_or_404(session, patient_user_id)
    uid = str(uuid.uuid4())
    safe = _safe_filename(file.filename or "report.bin")
    rel = f"{uid}_{safe}"
    dest = ensure_upload_dir() / rel
    content = await file.read()
    if len(content) > 8_000_000:
        raise HTTPException(status_code=413, detail="File too large (max 8MB)")
    dest.write_bytes(content)
    row = PatientReport(
        patient_user_id=patient_user_id,
        uploaded_by_user_id=doctor.id or 0,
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
def download_report_doctor(
    report_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    row = session.get(PatientReport, report_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Report not found")
    path = ensure_upload_dir() / row.stored_rel_path
    if not path.is_file():
        raise HTTPException(status_code=404, detail="File missing on server")
    return FileResponse(path, filename=row.file_name, media_type=row.mime_type)


@router.get("/patients/{patient_user_id}/dose-logs", response_model=list[DoseLogOut])
def dose_logs_doctor(
    patient_user_id: int,
    limit: int = 200,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    _patient_or_404(session, patient_user_id)
    lim = max(1, min(limit, 500))
    rows = session.exec(
        select(PatientDoseLog)
        .where(PatientDoseLog.patient_user_id == patient_user_id)
        .order_by(col(PatientDoseLog.logged_at).desc())
        .limit(lim)
    ).all()
    return [_dose_out(r) for r in rows]


def _dose_out(r: PatientDoseLog) -> DoseLogOut:
    return DoseLogOut(
        id=r.id or 0,
        patient_user_id=r.patient_user_id,
        date_key=r.date_key,
        task_key=r.task_key,
        taken=r.taken,
        logged_at=r.logged_at,
    )


@router.get("/emergency-alerts")
def emergency_list_doctor(
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
    open_only: bool = True,
):
    stmt = select(EmergencyAlert)
    if open_only:
        stmt = stmt.where(EmergencyAlert.acknowledged_at == None)  # noqa: E711
    stmt = stmt.order_by(col(EmergencyAlert.created_at).desc()).limit(200)
    rows = session.exec(stmt).all()
    out = []
    for r in rows:
        p = session.get(User, r.patient_user_id)
        out.append(
            {
                "id": r.id,
                "patient_user_id": r.patient_user_id,
                "patient_name": p.full_name if p else "",
                "patient_email": p.email if p else "",
                "message": r.message,
                "created_at": r.created_at,
                "acknowledged_at": r.acknowledged_at,
            }
        )
    return out


@router.post("/emergency-alerts/{alert_id}/ack")
def ack_emergency(
    alert_id: int,
    session: Session = Depends(get_session),
    doctor: User = _doctor_dep,
):
    row = session.get(EmergencyAlert, alert_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Alert not found")
    row.acknowledged_at = datetime.now(timezone.utc)
    row.acknowledged_by_user_id = doctor.id
    session.add(row)
    session.commit()
    return {"ok": True, "id": alert_id}


def _inapp_out(r: InAppAlert) -> InAppAlertOut:
    return InAppAlertOut(
        id=r.id or 0,
        severity=r.severity,
        category=r.category,
        title=r.title,
        body=r.body,
        read_at=r.read_at,
        created_at=r.created_at,
        source_user_id=r.source_user_id,
    )


@router.post("/patients/{patient_user_id}/alerts", response_model=InAppAlertOut)
def send_patient_in_app_alert(
    patient_user_id: int,
    body: DoctorPatientAlertCreate,
    session: Session = Depends(get_session),
    doctor: User = _doctor_dep,
):
    patient = _patient_or_404(session, patient_user_id)
    row = create_doctor_to_patient_alert(
        session,
        patient=patient,
        doctor=doctor,
        title=body.title,
        body=body.body,
        severity=body.severity,
    )
    session.commit()
    session.refresh(row)
    return _inapp_out(row)


@router.get("/prescriptions/{rx_id}/export")
def export_rx_text(
    rx_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor_dep,
):
    row = session.get(Prescription, rx_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Prescription not found")
    text = (
        f"Prescription #{row.id}\nPatient user id: {row.patient_user_id}\n"
        f"Medication: {row.medication_name}\nInstructions:\n{row.dosage_notes}\n"
    )
    return PlainTextResponse(text, media_type="text/plain")
