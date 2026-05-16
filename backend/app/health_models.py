"""SQLModel tables for Health Progress Monitoring."""

from datetime import datetime, timezone
from typing import Optional

from sqlmodel import Field, SQLModel


class HealthEmergencyContact(SQLModel, table=True):
    __tablename__ = "health_emergency_contact"

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    name: str = Field(max_length=120)
    relationship: str = Field(default="", max_length=80)
    phone: str = Field(default="", max_length=32)
    email: str = Field(default="", max_length=320)
    notify_sms: bool = Field(default=True)
    notify_email: bool = Field(default=True)
    notify_whatsapp: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HealthLabReport(SQLModel, table=True):
    __tablename__ = "health_lab_report"

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    title: str = Field(default="", max_length=200)
    file_name: str = Field(max_length=260)
    stored_rel_path: str = Field(max_length=500)
    mime_type: str = Field(default="application/octet-stream", max_length=128)
    report_type: str = Field(default="lab", max_length=32)
    ocr_text: str = Field(default="", max_length=50000)
    ocr_status: str = Field(default="pending", max_length=24)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    processed_at: Optional[datetime] = None


class HealthExtractedMetrics(SQLModel, table=True):
    __tablename__ = "health_extracted_metrics"

    id: Optional[int] = Field(default=None, primary_key=True)
    report_id: int = Field(foreign_key="health_lab_report.id", index=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    metrics_json: str = Field(default="{}", max_length=8000)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HealthAnalysis(SQLModel, table=True):
    __tablename__ = "health_analysis"

    id: Optional[int] = Field(default=None, primary_key=True)
    report_id: int = Field(foreign_key="health_lab_report.id", index=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    comparisons_json: str = Field(default="[]", max_length=16000)
    ai_summary: str = Field(default="", max_length=4000)
    risk_level: str = Field(default="green", max_length=16)
    recommendations_json: str = Field(default="[]", max_length=4000)
    medicine_effectiveness_json: str = Field(default="{}", max_length=4000)
    health_score: float = Field(default=0.0)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HealthScoreRecord(SQLModel, table=True):
    __tablename__ = "health_score_record"

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    report_id: Optional[int] = Field(default=None, foreign_key="health_lab_report.id")
    score: float = Field(default=0.0)
    risk_percent: float = Field(default=0.0)
    weekly_delta: float = Field(default=0.0)
    breakdown_json: str = Field(default="{}", max_length=4000)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class HealthAlertLog(SQLModel, table=True):
    __tablename__ = "health_alert_log"

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_user_id: int = Field(foreign_key="user.id", index=True)
    report_id: Optional[int] = Field(default=None, foreign_key="health_lab_report.id")
    severity: str = Field(max_length=16)
    message: str = Field(max_length=1000)
    channels_json: str = Field(default="{}", max_length=2000)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
