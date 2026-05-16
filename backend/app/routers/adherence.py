from collections import defaultdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..database import get_session
from ..models import Completion, Patient, RoutineAiDoseLog
from ..schemas import AdherenceStateResponse, CompleteTaskBody, ProfileUpdate

router = APIRouter(prefix="/adherence", tags=["adherence"])

ALLOWED_DISEASES = frozenset({"Diabetes", "BP", "Asthma"})


def _ensure_patient(session: Session) -> Patient:
    p = session.get(Patient, 1)
    if p is None:
        p = Patient(id=1)
        session.add(p)
        session.commit()
        session.refresh(p)
    return p


def _build_completions_map(session: Session) -> dict:
    rows = session.exec(select(Completion)).all()
    out: dict[str, dict[str, dict]] = defaultdict(dict)
    for row in rows:
        at = row.completed_at
        if at.tzinfo is None:
            at = at.replace(tzinfo=timezone.utc)
        out[row.date_key][row.task_key] = {"at": at.isoformat()}
    return dict(out)


@router.get("/state", response_model=AdherenceStateResponse)
def get_state(session: Session = Depends(get_session)):
    p = _ensure_patient(session)
    completions = _build_completions_map(session)
    return AdherenceStateResponse(
        version=1,
        profile={"name": p.name, "age": p.age, "disease": p.disease},
        completions=completions,
    )


@router.put("/profile", response_model=AdherenceStateResponse)
def update_profile(body: ProfileUpdate, session: Session = Depends(get_session)):
    p = _ensure_patient(session)
    data = body.model_dump(exclude_unset=True)
    if "disease" in data and data["disease"] is not None:
        if data["disease"] not in ALLOWED_DISEASES:
            raise HTTPException(400, detail=f"disease must be one of {sorted(ALLOWED_DISEASES)}")
    if "name" in data and data["name"] is not None:
        p.name = str(data["name"]).strip() or p.name
    if "age" in data:
        if data["age"] is None:
            p.age = 0
        else:
            if data["age"] < 1 or data["age"] > 120:
                raise HTTPException(400, detail="age must be between 1 and 120")
            p.age = int(data["age"])
    if "disease" in data and data["disease"] is not None:
        p.disease = data["disease"]
    session.add(p)
    session.commit()
    session.refresh(p)
    completions = _build_completions_map(session)
    return AdherenceStateResponse(
        version=1,
        profile={"name": p.name, "age": p.age, "disease": p.disease},
        completions=completions,
    )


@router.post("/complete", response_model=AdherenceStateResponse)
def complete_task(body: CompleteTaskBody, session: Session = Depends(get_session)):
    _ensure_patient(session)
    if body.disease not in ALLOWED_DISEASES:
        raise HTTPException(400, detail=f"disease must be one of {sorted(ALLOWED_DISEASES)}")

    if body.status != "taken":
        raise HTTPException(400, detail="Only status=taken is supported for this endpoint")

    if body.date_key:
        dk = body.date_key.strip()
        if len(dk) != 10 or dk[4] != "-" or dk[7] != "-":
            raise HTTPException(400, detail="date_key must be YYYY-MM-DD")
    else:
        dk = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    if body.task_key:
        tk = body.task_key.strip()
        if len(tk) > 64 or len(tk) < 3:
            raise HTTPException(400, detail="task_key length invalid")
        prefix = f"{body.disease}-"
        if not tk.startswith(prefix):
            raise HTTPException(400, detail="task_key must start with the disease prefix")
        if any(c for c in tk if c not in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-c_"):
            raise HTTPException(400, detail="task_key contains invalid characters")
        task_key = tk
    else:
        task_key = f"{body.disease}-{body.index}"
    existing = session.exec(
        select(Completion).where(Completion.date_key == dk, Completion.task_key == task_key)
    ).first()
    if body.completed_at is not None:
        completed_at = body.completed_at
        if completed_at.tzinfo is None:
            completed_at = completed_at.replace(tzinfo=timezone.utc)
    else:
        completed_at = datetime.now(timezone.utc)
    if existing:
        existing.completed_at = completed_at
        session.add(existing)
    else:
        session.add(Completion(date_key=dk, task_key=task_key, completed_at=completed_at))

    if body.detected_by_ai is True:
        conf = float(body.confidence_score) if body.confidence_score is not None else 0.0
        status_label = (body.adherence_status or "taken")[:32]
        session.add(
            RoutineAiDoseLog(
                patient_id=1,
                medication_id=body.medicine_id,
                date_key=dk,
                task_key=task_key,
                status="taken",
                detected_by_ai=True,
                confidence_score=conf,
                adherence_status=status_label,
                completed_at=completed_at,
                created_at=datetime.now(timezone.utc),
            )
        )
    session.commit()

    p = session.get(Patient, 1)
    completions = _build_completions_map(session)
    return AdherenceStateResponse(
        version=1,
        profile={"name": p.name, "age": p.age, "disease": p.disease},
        completions=completions,
    )
