from datetime import datetime
from typing import Any, Dict, Optional

from pydantic import BaseModel, EmailStr, Field


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    disease: Optional[str] = Field(None, description="Diabetes | BP | Asthma")


class CompleteTaskBody(BaseModel):
    disease: str
    index: int = Field(default=0, ge=0)
    task_key: Optional[str] = Field(
        None,
        max_length=64,
        description="Optional stable key (e.g. Diabetes-c-abc123). When set, overrides disease-index.",
    )
    date_key: Optional[str] = Field(
        None,
        description="YYYY-MM-DD; defaults to server UTC date if omitted",
    )
    medicine_id: Optional[int] = Field(None, description="RoutineMedication.id when applicable")
    status: str = Field(default="taken", pattern="^(taken|missed)$")
    detected_by_ai: Optional[bool] = None
    completed_at: Optional[datetime] = Field(None, description="Client-reported completion instant (ISO-8601)")
    confidence_score: Optional[float] = Field(None, ge=0.0, le=100.0)
    adherence_status: Optional[str] = Field(None, max_length=32)


class CompletionEntry(BaseModel):
    at: str


class AdherenceStateResponse(BaseModel):
    version: int = 1
    profile: Dict[str, Any]
    completions: Dict[str, Dict[str, CompletionEntry]]


class ChatRequest(BaseModel):
    message: str = Field("", max_length=4000)
    pathname: str = Field("", max_length=512)


class ChatResponse(BaseModel):
    reply: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=200)
    phone: str = Field(min_length=6, max_length=32)
    role: str = Field(pattern="^(patient|doctor)$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class AuthUserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUserOut


class AdminInviteRegister(BaseModel):
    invite_secret: str = Field(min_length=1, max_length=256)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=200)
    phone: str = Field(min_length=6, max_length=32)


class PrescriptionCreate(BaseModel):
    medication_name: str = Field(min_length=1, max_length=200)
    dosage_notes: str = Field(default="", max_length=4000)


class PrescriptionUpdate(BaseModel):
    medication_name: Optional[str] = Field(None, min_length=1, max_length=200)
    dosage_notes: Optional[str] = Field(None, max_length=4000)


class PrescriptionOut(BaseModel):
    id: int
    patient_user_id: int
    doctor_user_id: int
    medication_name: str
    dosage_notes: str
    created_at: datetime
    updated_at: datetime


class AppointmentCreate(BaseModel):
    starts_at: datetime
    doctor_user_id: Optional[int] = None
    purpose: str = Field(default="", max_length=800)


class AppointmentUpdate(BaseModel):
    starts_at: Optional[datetime] = None
    status: Optional[str] = Field(None, max_length=24)
    purpose: Optional[str] = Field(None, max_length=800)
    doctor_user_id: Optional[int] = None


class AppointmentOut(BaseModel):
    id: int
    patient_user_id: int
    doctor_user_id: Optional[int]
    starts_at: datetime
    status: str
    purpose: str
    created_at: datetime


class ReminderCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    cadence: str = Field(default="", max_length=400)
    active: bool = True


class ReminderUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    cadence: Optional[str] = Field(None, max_length=400)
    active: Optional[bool] = None


class ReminderOut(BaseModel):
    id: int
    patient_user_id: int
    created_by_user_id: int
    title: str
    cadence: str
    active: bool
    created_at: datetime


class ReportOut(BaseModel):
    id: int
    patient_user_id: int
    uploaded_by_user_id: int
    title: str
    file_name: str
    mime_type: str
    created_at: datetime


class DoseLogCreate(BaseModel):
    date_key: str = Field(min_length=10, max_length=10)
    task_key: str = Field(min_length=1, max_length=64)
    taken: bool = True


class DoseLogOut(BaseModel):
    id: int
    patient_user_id: int
    date_key: str
    task_key: str
    taken: bool
    logged_at: datetime


class SOSCreate(BaseModel):
    message: str = Field(default="Emergency SOS", max_length=500)


class UserBriefOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_suspended: bool
    created_at: datetime


class UserRoleUpdate(BaseModel):
    role: str = Field(pattern="^(patient|doctor|admin)$")


class UserSuspendBody(BaseModel):
    suspend: bool


class AnalyticsOut(BaseModel):
    users_total: int
    users_patient: int
    users_doctor: int
    users_admin: int
    users_suspended: int
    prescriptions: int
    appointments: int
    reports: int
    reminders: int
    emergency_open: int
    dose_logs: int


class DoctorPatientAlertCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    body: str = Field(default="", max_length=2000)
    severity: str = Field(default="info", pattern="^(info|warn|critical)$")


class InAppAlertOut(BaseModel):
    id: int
    severity: str
    category: str
    title: str
    body: str
    read_at: Optional[datetime] = None
    created_at: datetime
    source_user_id: Optional[int] = None


class DoctorDirectoryOut(BaseModel):
    id: int
    full_name: str
    email: str
