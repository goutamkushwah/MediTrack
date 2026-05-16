from collections.abc import Callable

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import Session

from .auth_tokens import decode_access_token
from .database import get_session
from .models import User

_bearer = HTTPBearer(auto_error=False)


def get_bearer_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Not authenticated")
    return credentials.credentials


def get_current_user(
    session: Session = Depends(get_session),
    token: str = Depends(get_bearer_token),
) -> User:
    try:
        payload = decode_access_token(token)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid or expired token") from None
    try:
        uid = int(payload.get("sub", "0"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid token subject") from None
    user = session.get(User, uid)
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    if user.is_suspended:
        raise HTTPException(status_code=403, detail="Account suspended")
    return user


def require_roles(*allowed: str) -> Callable[..., User]:
    allowed_l = {a.lower() for a in allowed}

    def _dep(user: User = Depends(get_current_user)) -> User:
        if (user.role or "").lower() not in allowed_l:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user

    return _dep
