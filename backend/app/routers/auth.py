from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..auth_tokens import create_access_token, hash_password, verify_password
from ..config import ADMIN_INVITE_SECRET
from ..database import get_session
from ..deps import get_current_user
from ..models import User
from ..schemas import (
    AdminInviteRegister,
    AuthUserOut,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_out(u: User) -> AuthUserOut:
    return AuthUserOut(id=u.id or 0, email=u.email, full_name=u.full_name, role=u.role)


@router.get("/me", response_model=AuthUserOut)
def read_me(current: User = Depends(get_current_user)):
    return _user_out(current)


@router.post("/register", response_model=TokenResponse)
def register(body: RegisterRequest, session: Session = Depends(get_session)):
    email = body.email.lower().strip()
    existing = session.exec(select(User).where(User.email == email)).first()
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists",
        )
    user = User(
        email=email,
        password_hash=hash_password(body.password),
        full_name=body.full_name.strip(),
        phone=body.phone.strip(),
        role=body.role,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    if user.id is None:
        raise HTTPException(status_code=500, detail="Could not create user")
    token = create_access_token(user_id=user.id, email=user.email, role=user.role)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=_user_out(user),
    )


@router.post("/register-admin-invite", response_model=TokenResponse)
def register_admin_invite(body: AdminInviteRegister, session: Session = Depends(get_session)):
    if not ADMIN_INVITE_SECRET or body.invite_secret != ADMIN_INVITE_SECRET:
        raise HTTPException(status_code=403, detail="Admin registration is disabled or invalid secret")
    email = body.email.lower().strip()
    existing = session.exec(select(User).where(User.email == email)).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = User(
        email=email,
        password_hash=hash_password(body.password),
        full_name=body.full_name.strip(),
        phone=body.phone.strip(),
        role="admin",
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    if user.id is None:
        raise HTTPException(status_code=500, detail="Could not create user")
    token = create_access_token(user_id=user.id, email=user.email, role=user.role)
    return TokenResponse(access_token=token, token_type="bearer", user=_user_out(user))


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, session: Session = Depends(get_session)):
    email = body.email.lower().strip()
    user = session.exec(select(User).where(User.email == email)).first()
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.id is None:
        raise HTTPException(status_code=500, detail="Invalid user record")
    if user.is_suspended:
        raise HTTPException(status_code=403, detail="Account suspended")
    token = create_access_token(user_id=user.id, email=user.email, role=user.role)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=_user_out(user),
    )
