from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, col, select

from ..database import get_session
from ..deps import get_current_user
from ..models import InAppAlert, User
from ..schemas import InAppAlertOut

router = APIRouter(prefix="/alerts", tags=["alerts"])


def _out(row: InAppAlert) -> InAppAlertOut:
    return InAppAlertOut(
        id=row.id or 0,
        severity=row.severity,
        category=row.category,
        title=row.title,
        body=row.body,
        read_at=row.read_at,
        created_at=row.created_at,
        source_user_id=row.source_user_id,
    )


@router.get("/me", response_model=list[InAppAlertOut])
def list_my_alerts(
    limit: int = 100,
    unread_only: bool = False,
    session: Session = Depends(get_session),
    me: User = Depends(get_current_user),
):
    uid = me.id or 0
    lim = max(1, min(limit, 300))
    stmt = select(InAppAlert).where(InAppAlert.user_id == uid)
    if unread_only:
        stmt = stmt.where(InAppAlert.read_at == None)  # noqa: E711
    stmt = stmt.order_by(col(InAppAlert.created_at).desc()).limit(lim)
    rows = session.exec(stmt).all()
    return [_out(r) for r in rows]


@router.get("/me/unread-count")
def unread_count(session: Session = Depends(get_session), me: User = Depends(get_current_user)):
    uid = me.id or 0
    rows = session.exec(
        select(InAppAlert).where(InAppAlert.user_id == uid, InAppAlert.read_at == None)  # noqa: E711
    ).all()
    return {"count": len(rows)}


@router.patch("/me/{alert_id}/read", response_model=InAppAlertOut)
def mark_alert_read(
    alert_id: int,
    session: Session = Depends(get_session),
    me: User = Depends(get_current_user),
):
    row = session.get(InAppAlert, alert_id)
    if row is None or row.user_id != me.id:
        raise HTTPException(status_code=404, detail="Alert not found")
    row.read_at = datetime.now(timezone.utc)
    session.add(row)
    session.commit()
    session.refresh(row)
    return _out(row)


@router.post("/me/read-all")
def mark_all_read(session: Session = Depends(get_session), me: User = Depends(get_current_user)):
    uid = me.id or 0
    rows = session.exec(select(InAppAlert).where(InAppAlert.user_id == uid, InAppAlert.read_at == None)).all()  # noqa: E711
    now = datetime.now(timezone.utc)
    for r in rows:
        r.read_at = now
        session.add(r)
    session.commit()
    return {"ok": True, "updated": len(rows)}
