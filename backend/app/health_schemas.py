from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class EmergencyContactCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    relationship: str = Field(default="", max_length=80)
    phone: str = Field(default="", max_length=32)
    email: str = Field(default="", max_length=320)
    notify_sms: bool = True
    notify_email: bool = True
    notify_whatsapp: bool = False


class EmergencyContactOut(EmergencyContactCreate):
    id: int
    patient_user_id: int
    created_at: datetime


class HealthReportOut(BaseModel):
    id: int
    patient_user_id: int
    title: str
    file_name: str
    mime_type: str
    report_type: str
    ocr_status: str
    created_at: datetime
    processed_at: Optional[datetime] = None
    has_metrics: bool = False
    risk_level: Optional[str] = None
    health_score: Optional[float] = None


class HealthReportDetailOut(HealthReportOut):
    ocr_text: str = ""
    metrics: Dict[str, Any] = Field(default_factory=dict)
    analysis: Optional[Dict[str, Any]] = None


class MetricComparisonOut(BaseModel):
    key: str
    label: str
    previous: Optional[float] = None
    current: Optional[float] = None
    unit: str = ""
    change_percent: Optional[float] = None
    status: str = "stable"
    risk: str = "green"


class HealthAnalysisOut(BaseModel):
    report_id: int
    comparisons: List[MetricComparisonOut]
    ai_summary: str
    risk_level: str
    recommendations: List[str]
    medicine_effectiveness: Dict[str, Any]
    health_score: float


class HealthScoreOut(BaseModel):
    score: float
    risk_percent: float
    weekly_delta: float
    breakdown: Dict[str, Any]
    recorded_at: datetime


class TrendVerdictOut(BaseModel):
    verdict: str
    headline: str
    detail: str = ""
    improved_count: int = 0
    worsened_count: int = 0
    stable_count: int = 0


class HealthDashboardOut(BaseModel):
    health_score: HealthScoreOut
    risk_level: str
    latest_summary: str
    latest_trend: TrendVerdictOut
    report_count: int
    critical_alerts_count: int
    trend_series: Dict[str, List[Dict[str, Any]]]
    recent_reports: List[HealthReportOut]
    adherence_hint: Optional[str] = None
    emergency_contact_count: int = 0


class HealthAlertOut(BaseModel):
    id: int
    severity: str
    message: str
    channels: Dict[str, Any]
    created_at: datetime
    report_id: Optional[int] = None


class ProcessReportResponse(BaseModel):
    ok: bool
    report_id: int
    ocr_status: str
    metrics: Dict[str, Any]
    analysis: HealthAnalysisOut
    trend: TrendVerdictOut
    alerts_sent: List[str] = Field(default_factory=list)
    care_team_notified: List[str] = Field(default_factory=list)


class UploadReportsResponse(BaseModel):
    reports: List[HealthReportOut]
    latest_process: Optional[ProcessReportResponse] = None
