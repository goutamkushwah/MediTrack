"""Health Progress Monitoring API."""

from __future__ import annotations

import json
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlmodel import Session, col, select

from ..database import get_session
from ..deps import require_roles
from ..health_models import (
    HealthAlertLog,
    HealthAnalysis,
    HealthEmergencyContact,
    HealthExtractedMetrics,
    HealthLabReport,
    HealthScoreRecord,
)
from ..health_schemas import (
    EmergencyContactCreate,
    EmergencyContactOut,
    HealthAlertOut,
    HealthAnalysisOut,
    HealthDashboardOut,
    HealthReportDetailOut,
    HealthReportOut,
    HealthScoreOut,
    MetricComparisonOut,
    ProcessReportResponse,
    TrendVerdictOut,
    UploadReportsResponse,
)
from ..models import PatientDoseLog, User
from ..upload_paths import ensure_upload_dir
from ..services.health_alerts import dispatch_health_alerts, dispatch_trend_report_to_care_team
from ..services.health_analyzer import (
    build_care_team_trend_message,
    compare_metrics,
    compute_overall_trend,
    generate_ai_summary,
    medicine_effectiveness,
)
from ..services.health_ocr import ai_enhance_parse, extract_text_from_file
from ..services.health_parser import parse_medical_metrics
from ..services.health_risk import critical_messages, overall_risk, risk_recommendations
from ..services.health_score import compute_health_score, weekly_delta

router = APIRouter(prefix="/health", tags=["health"])
_patient = Depends(require_roles("patient"))
_doctor = Depends(require_roles("doctor"))
_ALLOWED_MIME = {
    "application/pdf",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "text/plain",
}


def _safe_filename(name: str) -> str:
    base = Path(name).name
    return re.sub(r"[^a-zA-Z0-9._-]+", "_", base)[:200] or "report.bin"


def _report_out(row: HealthLabReport, session: Session) -> HealthReportOut:
    analysis = session.exec(
        select(HealthAnalysis).where(HealthAnalysis.report_id == row.id).order_by(col(HealthAnalysis.created_at).desc())
    ).first()
    metrics_row = session.exec(
        select(HealthExtractedMetrics).where(HealthExtractedMetrics.report_id == row.id)
    ).first()
    return HealthReportOut(
        id=row.id or 0,
        patient_user_id=row.patient_user_id,
        title=row.title,
        file_name=row.file_name,
        mime_type=row.mime_type,
        report_type=row.report_type,
        ocr_status=row.ocr_status,
        created_at=row.created_at,
        processed_at=row.processed_at,
        has_metrics=metrics_row is not None,
        risk_level=analysis.risk_level if analysis else None,
        health_score=analysis.health_score if analysis else None,
    )


def _trend_from_comparisons(comparisons: list[dict[str, Any]]) -> TrendVerdictOut:
    raw = compute_overall_trend(comparisons)
    return TrendVerdictOut(**raw)


def _default_trend_placeholder(report_count: int = 0) -> TrendVerdictOut:
    if report_count > 0:
        return TrendVerdictOut(
            verdict="unknown",
            headline="Reports uploaded — open History and tap Re-analyze, or upload another test to compare trends.",
            detail="Processing may still be running, or OCR could not extract lab values from the file.",
            improved_count=0,
            worsened_count=0,
            stable_count=0,
        )
    return TrendVerdictOut(
        verdict="unknown",
        headline="Upload at least two blood tests to see whether your results are improving or worsening.",
        detail="Use the Upload tab (PDF or image). After the second report, mediTrack compares markers automatically.",
        improved_count=0,
        worsened_count=0,
        stable_count=0,
    )


def _latest_trend_for_patient(session: Session, patient_user_id: int) -> TrendVerdictOut:
    analysis = session.exec(
        select(HealthAnalysis)
        .where(HealthAnalysis.patient_user_id == patient_user_id)
        .order_by(col(HealthAnalysis.created_at).desc())
    ).first()
    if not analysis:
        report_count = len(
            session.exec(
                select(HealthLabReport).where(HealthLabReport.patient_user_id == patient_user_id)
            ).all()
        )
        return _default_trend_placeholder(report_count)
    try:
        comparisons = json.loads(analysis.comparisons_json or "[]")
    except json.JSONDecodeError:
        comparisons = []
    return _trend_from_comparisons(comparisons)


def _adherence_pct(session: Session, patient_user_id: int, days: int = 14) -> float | None:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).date().isoformat()
    rows = session.exec(
        select(PatientDoseLog).where(
            PatientDoseLog.patient_user_id == patient_user_id,
            PatientDoseLog.date_key >= cutoff,
        )
    ).all()
    if not rows:
        return None
    taken = sum(1 for r in rows if r.taken)
    return round((taken / len(rows)) * 100, 1)


def _process_report_row(
    session: Session,
    report: HealthLabReport,
    patient: User,
    *,
    notify_care_team: bool = True,
) -> ProcessReportResponse:
    path = ensure_upload_dir() / "health" / report.stored_rel_path
    if not path.is_file():
        raise HTTPException(status_code=404, detail="File missing on server")

    report.ocr_status = "processing"
    session.add(report)
    session.commit()

    ocr = extract_text_from_file(path, report.mime_type)
    text = ocr.get("text", "")
    report.ocr_text = text[:50000]
    report.ocr_status = "done" if ocr.get("ok") else "failed"

    metrics = parse_medical_metrics(text)
    metrics = ai_enhance_parse(text, metrics)

    prev_metrics_row = session.exec(
        select(HealthExtractedMetrics)
        .where(HealthExtractedMetrics.patient_user_id == patient.id)
        .where(HealthExtractedMetrics.report_id != report.id)
        .order_by(col(HealthExtractedMetrics.created_at).desc())
    ).first()
    prev_metrics: dict[str, Any] = {}
    if prev_metrics_row:
        try:
            prev_metrics = json.loads(prev_metrics_row.metrics_json)
        except json.JSONDecodeError:
            prev_metrics = {}

    session.add(
        HealthExtractedMetrics(
            report_id=report.id or 0,
            patient_user_id=patient.id or 0,
            metrics_json=json.dumps(metrics)[:8000],
        )
    )

    comparisons = compare_metrics(metrics, prev_metrics)
    trend = _trend_from_comparisons(comparisons)
    risk = overall_risk(metrics)
    adherence = _adherence_pct(session, patient.id or 0)
    med_eff = medicine_effectiveness(comparisons, adherence)
    summary = generate_ai_summary(comparisons, metrics, risk)
    recs = risk_recommendations(metrics, risk)
    score_data = compute_health_score(metrics, comparisons, adherence)

    prior_scores = session.exec(
        select(HealthScoreRecord)
        .where(HealthScoreRecord.patient_user_id == patient.id)
        .order_by(col(HealthScoreRecord.created_at).desc())
        .limit(30)
    ).all()
    w_delta = weekly_delta(
        score_data["score"],
        [(s.created_at, s.score) for s in prior_scores],
    )

    analysis_row = HealthAnalysis(
        report_id=report.id or 0,
        patient_user_id=patient.id or 0,
        comparisons_json=json.dumps(comparisons)[:16000],
        ai_summary=summary[:4000],
        risk_level=risk,
        recommendations_json=json.dumps(recs)[:4000],
        medicine_effectiveness_json=json.dumps(med_eff)[:4000],
        health_score=score_data["score"],
    )
    session.add(analysis_row)

    session.add(
        HealthScoreRecord(
            patient_user_id=patient.id or 0,
            report_id=report.id,
            score=score_data["score"],
            risk_percent=score_data["risk_percent"],
            weekly_delta=w_delta,
            breakdown_json=json.dumps(score_data["breakdown"])[:4000],
        )
    )

    report.processed_at = datetime.now(timezone.utc)
    session.add(report)

    alerts_sent: list[str] = []
    care_team_notified: list[str] = []

    if risk == "red":
        msgs = critical_messages(metrics, patient.full_name or "Patient")
        if msgs:
            result = dispatch_health_alerts(
                session,
                patient=patient,
                report_id=report.id,
                messages=msgs,
                severity="critical",
            )
            alerts_sent = result.get("sent", [])

    if notify_care_team and (prev_metrics_row is not None or trend.verdict != "unknown"):
        pname = (patient.full_name or patient.email or "Patient").strip()
        trend_msg = build_care_team_trend_message(
            pname,
            trend=trend.model_dump(),
            ai_summary=summary,
            report_title=report.title or report.file_name,
        )
        notify_result = dispatch_trend_report_to_care_team(
            session,
            patient=patient,
            report_id=report.id,
            message=trend_msg,
            trend_verdict=trend.verdict,
            risk_level=risk,
        )
        care_team_notified = notify_result.get("sent", [])

    session.commit()
    session.refresh(analysis_row)

    analysis_out = HealthAnalysisOut(
        report_id=report.id or 0,
        comparisons=[MetricComparisonOut(**c) for c in comparisons],
        ai_summary=summary,
        risk_level=risk,
        recommendations=recs,
        medicine_effectiveness=med_eff,
        health_score=score_data["score"],
    )

    return ProcessReportResponse(
        ok=True,
        report_id=report.id or 0,
        ocr_status=report.ocr_status,
        metrics=metrics,
        analysis=analysis_out,
        trend=trend,
        alerts_sent=alerts_sent,
        care_team_notified=care_team_notified,
    )


@router.get("/dashboard", response_model=HealthDashboardOut)
def patient_dashboard(session: Session = Depends(get_session), me: User = _patient):
    uid = me.id or 0
    reports = session.exec(
        select(HealthLabReport)
        .where(HealthLabReport.patient_user_id == uid)
        .order_by(col(HealthLabReport.created_at).desc())
        .limit(20)
    ).all()

    latest_analysis = session.exec(
        select(HealthAnalysis)
        .where(HealthAnalysis.patient_user_id == uid)
        .order_by(col(HealthAnalysis.created_at).desc())
    ).first()

    latest_score = session.exec(
        select(HealthScoreRecord)
        .where(HealthScoreRecord.patient_user_id == uid)
        .order_by(col(HealthScoreRecord.created_at).desc())
    ).first()

    if latest_score:
        score_out = HealthScoreOut(
            score=latest_score.score,
            risk_percent=latest_score.risk_percent,
            weekly_delta=latest_score.weekly_delta,
            breakdown=json.loads(latest_score.breakdown_json or "{}"),
            recorded_at=latest_score.created_at,
        )
    else:
        score_out = HealthScoreOut(
            score=0.0,
            risk_percent=0.0,
            weekly_delta=0.0,
            breakdown={},
            recorded_at=datetime.now(timezone.utc),
        )

    trend_series: dict[str, list[dict[str, Any]]] = {}
    metric_rows = session.exec(
        select(HealthExtractedMetrics)
        .where(HealthExtractedMetrics.patient_user_id == uid)
        .order_by(col(HealthExtractedMetrics.created_at).asc())
        .limit(50)
    ).all()
    for mr in metric_rows:
        rep = session.get(HealthLabReport, mr.report_id)
        if not rep:
            continue
        try:
            data = json.loads(mr.metrics_json)
        except json.JSONDecodeError:
            continue
        for k, v in data.items():
            if str(k).startswith("_") or k == "bp":
                continue
            try:
                fv = float(v)
            except (TypeError, ValueError):
                continue
            trend_series.setdefault(k, []).append(
                {"date": rep.created_at.isoformat(), "value": fv, "report_id": rep.id}
            )

    crit_count = session.exec(
        select(HealthAlertLog)
        .where(HealthAlertLog.patient_user_id == uid, HealthAlertLog.severity == "critical")
    ).all()

    adherence = _adherence_pct(session, uid)
    adherence_hint = None
    if adherence is not None:
        adherence_hint = f"Medication adherence (14d): {adherence}%"

    contact_count = len(
        session.exec(
            select(HealthEmergencyContact).where(HealthEmergencyContact.patient_user_id == uid)
        ).all()
    )

    return HealthDashboardOut(
        health_score=score_out,
        risk_level=latest_analysis.risk_level if latest_analysis else "green",
        latest_summary=latest_analysis.ai_summary if latest_analysis else "Upload a lab report to begin AI health monitoring.",
        latest_trend=_latest_trend_for_patient(session, uid),
        report_count=len(reports),
        critical_alerts_count=len(crit_count),
        trend_series=trend_series,
        recent_reports=[_report_out(r, session) for r in reports[:8]],
        adherence_hint=adherence_hint,
        emergency_contact_count=contact_count,
    )


@router.get("/reports", response_model=list[HealthReportOut])
def list_reports(session: Session = Depends(get_session), me: User = _patient):
    uid = me.id or 0
    rows = session.exec(
        select(HealthLabReport)
        .where(HealthLabReport.patient_user_id == uid)
        .order_by(col(HealthLabReport.created_at).desc())
    ).all()
    return [_report_out(r, session) for r in rows]


@router.post("/reports/upload", response_model=UploadReportsResponse)
async def upload_reports(
    session: Session = Depends(get_session),
    me: User = _patient,
    title: Annotated[str, Form()] = "",
    report_type: Annotated[str, Form()] = "lab",
    files: list[UploadFile] = File(...),
    auto_process: Annotated[bool, Form()] = True,
    notify_care_team: Annotated[bool, Form()] = True,
):
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")
    uid = me.id or 0
    health_dir = ensure_upload_dir() / "health"
    health_dir.mkdir(parents=True, exist_ok=True)
    created: list[HealthReportOut] = []
    latest_process: ProcessReportResponse | None = None

    for file in files[:10]:
        mime = (file.content_type or "").lower()
        if mime and mime not in _ALLOWED_MIME and not mime.startswith("image/"):
            raise HTTPException(status_code=400, detail=f"Unsupported file type: {mime}")

        safe = _safe_filename(file.filename or "report.bin")
        rel = f"{uuid.uuid4()}_{safe}"
        dest = health_dir / rel
        content = await file.read()
        if len(content) > 12_000_000:
            raise HTTPException(status_code=413, detail="File too large (max 12MB)")
        dest.write_bytes(content)

        row = HealthLabReport(
            patient_user_id=uid,
            title=(title or safe)[:200],
            file_name=safe,
            stored_rel_path=rel,
            mime_type=mime or "application/octet-stream",
            report_type=(report_type or "lab")[:32],
            ocr_status="pending",
        )
        session.add(row)
        session.commit()
        session.refresh(row)

        if auto_process:
            try:
                latest_process = _process_report_row(
                    session, row, me, notify_care_team=notify_care_team
                )
            except HTTPException:
                raise
            except Exception:
                row.ocr_status = "failed"
                session.add(row)
                session.commit()

        created.append(_report_out(row, session))

    return UploadReportsResponse(reports=created, latest_process=latest_process)


@router.get("/reports/{report_id}", response_model=HealthReportDetailOut)
def get_report(report_id: int, session: Session = Depends(get_session), me: User = _patient):
    row = session.get(HealthLabReport, report_id)
    if row is None or row.patient_user_id != me.id:
        raise HTTPException(status_code=404, detail="Report not found")

    metrics: dict[str, Any] = {}
    mr = session.exec(select(HealthExtractedMetrics).where(HealthExtractedMetrics.report_id == report_id)).first()
    if mr:
        try:
            metrics = json.loads(mr.metrics_json)
        except json.JSONDecodeError:
            metrics = {}

    analysis = session.exec(select(HealthAnalysis).where(HealthAnalysis.report_id == report_id)).first()
    analysis_dict = None
    if analysis:
        try:
            comparisons = json.loads(analysis.comparisons_json)
        except json.JSONDecodeError:
            comparisons = []
        analysis_dict = {
            "comparisons": comparisons,
            "ai_summary": analysis.ai_summary,
            "risk_level": analysis.risk_level,
            "recommendations": json.loads(analysis.recommendations_json or "[]"),
            "medicine_effectiveness": json.loads(analysis.medicine_effectiveness_json or "{}"),
            "health_score": analysis.health_score,
            "trend": _trend_from_comparisons(comparisons).model_dump(),
        }

    base = _report_out(row, session)
    return HealthReportDetailOut(
        **base.model_dump(),
        ocr_text=row.ocr_text[:8000] if row.ocr_text else "",
        metrics=metrics,
        analysis=analysis_dict,
    )


@router.get("/reports/{report_id}/file")
def download_report_file(report_id: int, session: Session = Depends(get_session), me: User = _patient):
    row = session.get(HealthLabReport, report_id)
    if row is None or row.patient_user_id != me.id:
        raise HTTPException(status_code=404, detail="Report not found")
    path = ensure_upload_dir() / "health" / row.stored_rel_path
    if not path.is_file():
        raise HTTPException(status_code=404, detail="File missing")
    return FileResponse(path, filename=row.file_name, media_type=row.mime_type)


@router.post("/reports/{report_id}/process", response_model=ProcessReportResponse)
def process_report(
    report_id: int,
    notify_care_team: bool = True,
    session: Session = Depends(get_session),
    me: User = _patient,
):
    row = session.get(HealthLabReport, report_id)
    if row is None or row.patient_user_id != me.id:
        raise HTTPException(status_code=404, detail="Report not found")
    return _process_report_row(session, row, me, notify_care_team=notify_care_team)


@router.post("/reports/{report_id}/notify-care-team", response_model=ProcessReportResponse)
def notify_care_team_for_report(
    report_id: int,
    session: Session = Depends(get_session),
    me: User = _patient,
):
    """Re-send lab trend summary to doctors and family emergency contacts."""
    row = session.get(HealthLabReport, report_id)
    if row is None or row.patient_user_id != me.id:
        raise HTTPException(status_code=404, detail="Report not found")
    analysis = session.exec(select(HealthAnalysis).where(HealthAnalysis.report_id == report_id)).first()
    if not analysis:
        raise HTTPException(status_code=400, detail="Report has not been analyzed yet")
    try:
        comparisons = json.loads(analysis.comparisons_json or "[]")
    except json.JSONDecodeError:
        comparisons = []
    trend = _trend_from_comparisons(comparisons)
    pname = (me.full_name or me.email or "Patient").strip()
    msg = build_care_team_trend_message(
        pname,
        trend=trend.model_dump(),
        ai_summary=analysis.ai_summary,
        report_title=row.title or row.file_name,
    )
    result = dispatch_trend_report_to_care_team(
        session,
        patient=me,
        report_id=report_id,
        message=msg,
        trend_verdict=trend.verdict,
        risk_level=analysis.risk_level,
    )
    session.commit()
    metrics: dict[str, Any] = {}
    mr = session.exec(select(HealthExtractedMetrics).where(HealthExtractedMetrics.report_id == report_id)).first()
    if mr:
        try:
            metrics = json.loads(mr.metrics_json)
        except json.JSONDecodeError:
            metrics = {}
    try:
        recs = json.loads(analysis.recommendations_json or "[]")
    except json.JSONDecodeError:
        recs = []
    try:
        med_eff = json.loads(analysis.medicine_effectiveness_json or "{}")
    except json.JSONDecodeError:
        med_eff = {}
    analysis_out = HealthAnalysisOut(
        report_id=report_id,
        comparisons=[MetricComparisonOut(**c) for c in comparisons],
        ai_summary=analysis.ai_summary,
        risk_level=analysis.risk_level,
        recommendations=recs,
        medicine_effectiveness=med_eff,
        health_score=analysis.health_score,
    )
    return ProcessReportResponse(
        ok=True,
        report_id=report_id,
        ocr_status=row.ocr_status,
        metrics=metrics,
        analysis=analysis_out,
        trend=trend,
        alerts_sent=[],
        care_team_notified=result.get("sent", []),
    )


@router.get("/score", response_model=HealthScoreOut)
def current_score(session: Session = Depends(get_session), me: User = _patient):
    row = session.exec(
        select(HealthScoreRecord)
        .where(HealthScoreRecord.patient_user_id == me.id)
        .order_by(col(HealthScoreRecord.created_at).desc())
    ).first()
    if not row:
        return HealthScoreOut(
            score=0.0,
            risk_percent=0.0,
            weekly_delta=0.0,
            breakdown={},
            recorded_at=datetime.now(timezone.utc),
        )
    return HealthScoreOut(
        score=row.score,
        risk_percent=row.risk_percent,
        weekly_delta=row.weekly_delta,
        breakdown=json.loads(row.breakdown_json or "{}"),
        recorded_at=row.created_at,
    )


@router.get("/alerts", response_model=list[HealthAlertOut])
def list_alerts(limit: int = 50, session: Session = Depends(get_session), me: User = _patient):
    lim = max(1, min(limit, 200))
    rows = session.exec(
        select(HealthAlertLog)
        .where(HealthAlertLog.patient_user_id == me.id)
        .order_by(col(HealthAlertLog.created_at).desc())
        .limit(lim)
    ).all()
    out: list[HealthAlertOut] = []
    for r in rows:
        try:
            ch = json.loads(r.channels_json or "{}")
        except json.JSONDecodeError:
            ch = {}
        out.append(
            HealthAlertOut(
                id=r.id or 0,
                severity=r.severity,
                message=r.message,
                channels=ch,
                created_at=r.created_at,
                report_id=r.report_id,
            )
        )
    return out


@router.get("/emergency-contacts", response_model=list[EmergencyContactOut])
def list_contacts(session: Session = Depends(get_session), me: User = _patient):
    rows = session.exec(
        select(HealthEmergencyContact).where(HealthEmergencyContact.patient_user_id == me.id)
    ).all()
    return [
        EmergencyContactOut(
            id=r.id or 0,
            patient_user_id=r.patient_user_id,
            name=r.name,
            relationship=r.relationship,
            phone=r.phone,
            email=r.email,
            notify_sms=r.notify_sms,
            notify_email=r.notify_email,
            notify_whatsapp=r.notify_whatsapp,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/emergency-contacts", response_model=EmergencyContactOut)
def create_contact(
    body: EmergencyContactCreate,
    session: Session = Depends(get_session),
    me: User = _patient,
):
    row = HealthEmergencyContact(
        patient_user_id=me.id or 0,
        name=body.name.strip(),
        relationship=body.relationship.strip(),
        phone=body.phone.strip(),
        email=body.email.strip(),
        notify_sms=body.notify_sms,
        notify_email=body.notify_email,
        notify_whatsapp=body.notify_whatsapp,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return EmergencyContactOut(
        id=row.id or 0,
        patient_user_id=row.patient_user_id,
        name=row.name,
        relationship=row.relationship,
        phone=row.phone,
        email=row.email,
        notify_sms=row.notify_sms,
        notify_email=row.notify_email,
        notify_whatsapp=row.notify_whatsapp,
        created_at=row.created_at,
    )


@router.delete("/emergency-contacts/{contact_id}")
def delete_contact(contact_id: int, session: Session = Depends(get_session), me: User = _patient):
    row = session.get(HealthEmergencyContact, contact_id)
    if row is None or row.patient_user_id != me.id:
        raise HTTPException(status_code=404, detail="Contact not found")
    session.delete(row)
    session.commit()
    return {"ok": True}


@router.get("/patients/{patient_user_id}/dashboard", response_model=HealthDashboardOut)
def doctor_patient_dashboard(
    patient_user_id: int,
    session: Session = Depends(get_session),
    _: User = _doctor,
):
    patient = session.get(User, patient_user_id)
    if patient is None or (patient.role or "").lower() != "patient":
        raise HTTPException(status_code=404, detail="Patient not found")
    # Reuse dashboard logic with impersonation
    uid = patient_user_id
    reports = session.exec(
        select(HealthLabReport)
        .where(HealthLabReport.patient_user_id == uid)
        .order_by(col(HealthLabReport.created_at).desc())
        .limit(20)
    ).all()
    latest_analysis = session.exec(
        select(HealthAnalysis)
        .where(HealthAnalysis.patient_user_id == uid)
        .order_by(col(HealthAnalysis.created_at).desc())
    ).first()
    latest_score = session.exec(
        select(HealthScoreRecord)
        .where(HealthScoreRecord.patient_user_id == uid)
        .order_by(col(HealthScoreRecord.created_at).desc())
    ).first()
    if latest_score:
        score_out = HealthScoreOut(
            score=latest_score.score,
            risk_percent=latest_score.risk_percent,
            weekly_delta=latest_score.weekly_delta,
            breakdown=json.loads(latest_score.breakdown_json or "{}"),
            recorded_at=latest_score.created_at,
        )
    else:
        score_out = HealthScoreOut(
            score=0.0, risk_percent=0.0, weekly_delta=0.0, breakdown={}, recorded_at=datetime.now(timezone.utc)
        )
    trend_series: dict[str, list[dict[str, Any]]] = {}
    metric_rows = session.exec(
        select(HealthExtractedMetrics)
        .where(HealthExtractedMetrics.patient_user_id == uid)
        .order_by(col(HealthExtractedMetrics.created_at).asc())
        .limit(50)
    ).all()
    for mr in metric_rows:
        rep = session.get(HealthLabReport, mr.report_id)
        if not rep:
            continue
        try:
            data = json.loads(mr.metrics_json)
        except json.JSONDecodeError:
            continue
        for k, v in data.items():
            if str(k).startswith("_") or k == "bp":
                continue
            try:
                fv = float(v)
            except (TypeError, ValueError):
                continue
            trend_series.setdefault(k, []).append(
                {"date": rep.created_at.isoformat(), "value": fv, "report_id": rep.id}
            )
    crit_count = session.exec(
        select(HealthAlertLog).where(HealthAlertLog.patient_user_id == uid, HealthAlertLog.severity == "critical")
    ).all()
    contact_count = len(
        session.exec(
            select(HealthEmergencyContact).where(HealthEmergencyContact.patient_user_id == uid)
        ).all()
    )
    return HealthDashboardOut(
        health_score=score_out,
        risk_level=latest_analysis.risk_level if latest_analysis else "green",
        latest_summary=latest_analysis.ai_summary if latest_analysis else "No reports yet.",
        latest_trend=_latest_trend_for_patient(session, uid),
        report_count=len(reports),
        critical_alerts_count=len(crit_count),
        trend_series=trend_series,
        recent_reports=[_report_out(r, session) for r in reports[:8]],
        adherence_hint=None,
        emergency_contact_count=contact_count,
    )
