from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, or_
from sqlmodel import Session, col, select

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
from ..schemas import AnalyticsOut, UserBriefOut, UserRoleUpdate, UserSuspendBody

router = APIRouter(prefix="/admin", tags=["admin"])
_admin_dep = Depends(require_roles("admin"))


@router.get("/analytics", response_model=AnalyticsOut)
def analytics(session: Session = Depends(get_session), _: User = _admin_dep):
    users = session.exec(select(User)).all()
    users_total = len(users)
    users_patient = sum(1 for u in users if (u.role or "").lower() == "patient")
    users_doctor = sum(1 for u in users if (u.role or "").lower() == "doctor")
    users_admin = sum(1 for u in users if (u.role or "").lower() == "admin")
    users_suspended = sum(1 for u in users if u.is_suspended)
    prescriptions = len(session.exec(select(Prescription.id)).all())
    appointments = len(session.exec(select(CareAppointment.id)).all())
    reports = len(session.exec(select(PatientReport.id)).all())
    reminders = len(session.exec(select(MedicineReminder.id)).all())
    dose_logs = len(session.exec(select(PatientDoseLog.id)).all())
    open_rows = session.exec(select(EmergencyAlert.id).where(EmergencyAlert.acknowledged_at == None)).all()  # noqa: E711
    emergency_open = len(open_rows)
    return AnalyticsOut(
        users_total=users_total,
        users_patient=users_patient,
        users_doctor=users_doctor,
        users_admin=users_admin,
        users_suspended=users_suspended,
        prescriptions=prescriptions,
        appointments=appointments,
        reports=reports,
        reminders=reminders,
        emergency_open=emergency_open,
        dose_logs=dose_logs,
    )


@router.get("/users", response_model=list[UserBriefOut])
def list_users(
    q: str = "",
    role: str = "",
    session: Session = Depends(get_session),
    _: User = _admin_dep,
):
    stmt = select(User).order_by(col(User.created_at).desc())
    if role.strip():
        stmt = stmt.where(User.role == role.strip().lower())
    rows = session.exec(stmt).all()
    if q.strip():
        n = q.strip().lower()
        rows = [u for u in rows if n in (u.email or "").lower() or n in (u.full_name or "").lower()]
    return [
        UserBriefOut(
            id=u.id or 0,
            email=u.email,
            full_name=u.full_name,
            role=u.role,
            is_suspended=u.is_suspended,
            created_at=u.created_at,
        )
        for u in rows
    ]


@router.patch("/users/{user_id}/role", response_model=UserBriefOut)
def set_user_role(
    user_id: int,
    body: UserRoleUpdate,
    session: Session = Depends(get_session),
    _: User = _admin_dep,
):
    u = session.get(User, user_id)
    if u is None:
        raise HTTPException(status_code=404, detail="User not found")
    u.role = body.role.strip().lower()
    session.add(u)
    session.commit()
    session.refresh(u)
    return UserBriefOut(
        id=u.id or 0,
        email=u.email,
        full_name=u.full_name,
        role=u.role,
        is_suspended=u.is_suspended,
        created_at=u.created_at,
    )


@router.patch("/users/{user_id}/suspend", response_model=UserBriefOut)
def set_user_suspend(
    user_id: int,
    body: UserSuspendBody,
    session: Session = Depends(get_session),
    admin: User = _admin_dep,
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Use another admin account to change your suspension state")
    u = session.get(User, user_id)
    if u is None:
        raise HTTPException(status_code=404, detail="User not found")
    u.is_suspended = bool(body.suspend)
    session.add(u)
    session.commit()
    session.refresh(u)
    return UserBriefOut(
        id=u.id or 0,
        email=u.email,
        full_name=u.full_name,
        role=u.role,
        is_suspended=u.is_suspended,
        created_at=u.created_at,
    )


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    session: Session = Depends(get_session),
    admin: User = _admin_dep,
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    u = session.get(User, user_id)
    if u is None:
        raise HTTPException(status_code=404, detail="User not found")
    uid = user_id
    session.exec(delete(PatientDoseLog).where(PatientDoseLog.patient_user_id == uid))
    session.exec(
        delete(InAppAlert).where(
            or_(
                InAppAlert.user_id == uid,
                InAppAlert.source_user_id == uid,
            )
        )
    )
    session.exec(
        delete(EmergencyAlert).where(
            or_(
                EmergencyAlert.patient_user_id == uid,
                EmergencyAlert.acknowledged_by_user_id == uid,
            )
        )
    )
    session.exec(
        delete(MedicineReminder).where(
            or_(
                MedicineReminder.patient_user_id == uid,
                MedicineReminder.created_by_user_id == uid,
            )
        )
    )
    session.exec(
        delete(PatientReport).where(
            or_(
                PatientReport.patient_user_id == uid,
                PatientReport.uploaded_by_user_id == uid,
            )
        )
    )
    session.exec(
        delete(CareAppointment).where(
            or_(
                CareAppointment.patient_user_id == uid,
                CareAppointment.doctor_user_id == uid,
            )
        )
    )
    session.exec(
        delete(Prescription).where(
            or_(
                Prescription.patient_user_id == uid,
                Prescription.doctor_user_id == uid,
            )
        )
    )
    session.delete(u)
    session.commit()
    return {"ok": True, "id": user_id}
