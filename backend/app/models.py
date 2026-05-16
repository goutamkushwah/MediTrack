from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, SQLModel


class Patient(SQLModel, table=True):
    """Single patient row (id=1); profile is filled in by the user or client."""

    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = ""
    age: int = 0
    disease: str = ""


class User(SQLModel, table=True):
    """Registered app user (login / register). Roles: patient | doctor | admin."""

    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(index=True, unique=True, max_length=320)
    password_hash: str = Field(max_length=128)
    full_name: str = Field(max_length=200)
    phone: str = Field(max_length=32)
    role: str = Field(max_length=32, description="patient | doctor | admin")
    is_suspended: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Completion(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("date_key", "task_key", name="uq_completion_day_task"),)

    id: Optional[int] = Field(default=None, primary_key=True)
    date_key: str = Field(index=True, max_length=10)
    task_key: str = Field(index=True, max_length=64)
    completed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Prescription(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    doctor_user_id: int = Field(foreign_key="user.id", index=True)
    medication_name: str = Field(max_length=200)
    dosage_notes: str = Field(default="", max_length=4000)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CareAppointment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    doctor_user_id: Optional[int] = Field(default=None, foreign_key="user.id", index=True)
    starts_at: datetime
    status: str = Field(default="pending", max_length=24)
    purpose: str = Field(default="", max_length=800)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class PatientReport(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    uploaded_by_user_id: int = Field(foreign_key="user.id", index=True)
    title: str = Field(default="", max_length=200)
    file_name: str = Field(max_length=260)
    stored_rel_path: str = Field(max_length=500)
    mime_type: str = Field(default="application/octet-stream", max_length=128)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MedicineReminder(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    created_by_user_id: int = Field(foreign_key="user.id", index=True)
    title: str = Field(max_length=200)
    cadence: str = Field(default="", max_length=400)
    active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class EmergencyAlert(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    message: str = Field(default="Emergency SOS", max_length=500)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    acknowledged_at: Optional[datetime] = None
    acknowledged_by_user_id: Optional[int] = Field(default=None, foreign_key="user.id")


class PatientDoseLog(SQLModel, table=True):
    __table_args__ = (
        UniqueConstraint("patient_user_id", "date_key", "task_key", name="uq_dose_patient_day_task"),
    )

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    date_key: str = Field(index=True, max_length=10)
    task_key: str = Field(index=True, max_length=64)
    taken: bool = Field(default=True)
    logged_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RoutineMedication(SQLModel, table=True):
    """Medicine schedule rows for the Routine module (not tied to auth users in v1)."""

    __tablename__ = "routine_medication"

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_id: int = Field(default=1, index=True)
    disease: str = Field(max_length=32, index=True)
    name: str = Field(max_length=200)
    dosage: str = Field(default="", max_length=160)
    time_ampm: str = Field(max_length=20)
    weekdays_json: str = Field(default="[0,1,2,3,4,5,6]", max_length=120)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RoutineAlarmEvent(SQLModel, table=True):
    """Alarm / reminder lifecycle events from the Routine page."""

    __tablename__ = "routine_alarm_event"

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_id: int = Field(default=1, index=True)
    medication_id: Optional[int] = Field(default=None, index=True)
    action: str = Field(max_length=32)
    detail: str = Field(default="", max_length=400)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RoutineAiDoseLog(SQLModel, table=True):
    """AI-assisted dose confirmations from the Routine alarm (optional analytics)."""

    __tablename__ = "routine_ai_dose_log"

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_id: int = Field(default=1, index=True)
    medication_id: Optional[int] = Field(default=None, index=True)
    date_key: str = Field(max_length=10, index=True)
    task_key: str = Field(max_length=64, index=True)
    status: str = Field(max_length=16)
    detected_by_ai: bool = Field(default=False)
    confidence_score: float = Field(default=0.0)
    adherence_status: str = Field(default="", max_length=32)
    completed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class InAppAlert(SQLModel, table=True):
    """In-app notification for a user (patient or doctor inbox)."""

    __tablename__ = "app_alert"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    source_user_id: Optional[int] = Field(default=None, foreign_key="user.id", index=True)
    severity: str = Field(max_length=16, description="info | warn | critical")
    category: str = Field(max_length=32, description="sos | doctor_message | system")
    title: str = Field(max_length=200)
    body: str = Field(default="", max_length=2000)
    read_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
