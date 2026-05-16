from datetime import datetime, timezone

from sqlmodel import Session, select

from .models import InAppAlert, User


def dispatch_sos_in_app_alerts(session: Session, patient: User, message: str) -> None:
    """Record SOS in each doctor's alert inbox and confirm to the patient."""
    now = datetime.now(timezone.utc)
    clean = message.strip()[:500]
    pid = patient.id or 0
    session.add(
        InAppAlert(
            user_id=pid,
            source_user_id=None,
            severity="critical",
            category="sos",
            title="SOS recorded",
            body=clean,
            read_at=None,
            created_at=now,
        )
    )
    pname = (patient.full_name or patient.email or "Patient").strip()
    doctors = session.exec(select(User).where(User.role == "doctor", User.is_suspended == False)).all()  # noqa: E712
    for d in doctors:
        if d.id is None:
            continue
        session.add(
            InAppAlert(
                user_id=d.id,
                source_user_id=pid,
                severity="critical",
                category="sos",
                title=f"Emergency SOS — {pname}",
                body=clean,
                read_at=None,
                created_at=now,
            )
        )


def create_doctor_to_patient_alert(
    session: Session,
    *,
    patient: User,
    doctor: User,
    title: str,
    body: str,
    severity: str,
) -> InAppAlert:
    now = datetime.now(timezone.utc)
    row = InAppAlert(
        user_id=patient.id or 0,
        source_user_id=doctor.id,
        severity=severity[:16],
        category="doctor_message",
        title=title.strip()[:200],
        body=body.strip()[:2000],
        read_at=None,
        created_at=now,
    )
    session.add(row)
    return row
