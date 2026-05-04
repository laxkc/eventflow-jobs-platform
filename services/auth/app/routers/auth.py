from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from services.auth.app.db import get_session
from services.auth.app.events import enqueue_user_registered
from services.auth.app.models import User
from services.auth.app.schemas.auth import (
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenPair,
    UserOut,
)
from services.auth.app.services.password import hash_password, verify_password
from services.auth.app.services.tokens import decode_token, issue_token_pair, jwks

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def register(req: RegisterRequest, session: AsyncSession = Depends(get_session)) -> UserOut:
    user = User(email=req.email.lower(), password_hash=hash_password(req.password))
    session.add(user)
    try:
        await session.flush()  # populate user.id + user.created_at
        enqueue_user_registered(session, user.id, user.email, user.created_at)
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    return UserOut(id=user.id, email=user.email, created_at=user.created_at)


@router.post("/login", response_model=TokenPair)
async def login(req: LoginRequest, session: AsyncSession = Depends(get_session)) -> TokenPair:
    res = await session.execute(select(User).where(User.email == req.email.lower()))
    user = res.scalar_one_or_none()
    if user is None or not verify_password(req.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")
    tokens = issue_token_pair(user.id, user.email)
    return TokenPair(**tokens)


@router.post("/refresh", response_model=TokenPair)
async def refresh(req: RefreshRequest, session: AsyncSession = Depends(get_session)) -> TokenPair:
    try:
        claims = decode_token(req.refresh_token, expected_type="refresh")
    except Exception:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token")
    user_id = UUID(claims["sub"])
    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    tokens = issue_token_pair(user.id, user.email)
    return TokenPair(**tokens)


@router.get("/me", response_model=UserOut)
async def me(
    authorization: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> UserOut:
    # Lightweight: parse Authorization header. The Gateway will verify upstream;
    # this endpoint is also useful for direct debugging.
    from fastapi import Header  # noqa: WPS433

    raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "Use Gateway-injected /me")


@router.get("/.well-known/jwks.json")
def get_jwks() -> dict:
    return jwks()
