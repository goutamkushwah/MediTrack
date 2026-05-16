"""Pydantic schemas for Routine workspace APIs (isolated from auth routers)."""

from typing import Literal, Optional

from pydantic import BaseModel, Field


class RoutineMedicineOut(BaseModel):
    id: int
    patient_id: int
    disease: str
    name: str
    dosage: str
    time_ampm: str
    weekdays: list[int]


class RoutineMedicineCreate(BaseModel):
    disease: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=200)
    dosage: str = Field(default="", max_length=160)
    time_ampm: str = Field(min_length=1, max_length=20)
    weekdays: list[int] = Field(default_factory=lambda: list(range(7)))


class RoutineMedicineUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=200)
    dosage: Optional[str] = Field(default=None, max_length=160)
    time_ampm: Optional[str] = Field(default=None, max_length=20)
    weekdays: Optional[list[int]] = None


class RoutineAlarmEventIn(BaseModel):
    medication_id: Optional[int] = None
    action: Literal["fired", "taken", "snooze", "dismiss", "vision_auto", "missed_ping"]
    detail: str = Field(default="", max_length=400)


class RoutineSmsOut(BaseModel):
    ok: bool
    provider: str = "twilio"
    message: str = ""


class RoutineSmsSend(BaseModel):
    to_e164: str = Field(min_length=8, max_length=20, description="E.164, e.g. +15551234567")
    body: str = Field(min_length=1, max_length=800)


class RoutineCaretakerMissedIn(BaseModel):
    caretaker_phone_e164: str = Field(min_length=8, max_length=20)
    patient_label: str = Field(default="Patient", max_length=120)
    medicine_name: str = Field(min_length=1, max_length=200)
    scheduled_time: str = Field(min_length=1, max_length=40)


class RoutineProgressDay(BaseModel):
    date: str
    taken: int
    scheduled: int
    missed: int


class RoutineProgressOut(BaseModel):
    disease: str
    days: list[RoutineProgressDay]
    weekly_completion_pct: float


class RoutineDayStatusRow(BaseModel):
    medication_id: int
    name: str
    dosage: str
    time_ampm: str
    status: Literal["pending", "taken", "missed"]


class RoutineDayStatusOut(BaseModel):
    date: str
    disease: str
    rows: list[RoutineDayStatusRow]
