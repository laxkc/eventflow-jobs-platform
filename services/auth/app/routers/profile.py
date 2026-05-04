from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from services.auth.app.db import get_session
from services.auth.app.models import Profile
from services.auth.app.schemas.profile import ProfileIn, ProfileOut
from services.auth.app.services.auth_dep import current_user_id

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("", response_model=ProfileOut)
async def get_profile(
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfileOut:
    p = await session.get(Profile, user_id)
    if p is None:
        return ProfileOut()
    return ProfileOut.model_validate(p, from_attributes=True)


@router.put("", response_model=ProfileOut)
async def upsert_profile(
    req: ProfileIn,
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfileOut:
    p = await session.get(Profile, user_id)
    if p is None:
        p = Profile(user_id=user_id, **req.model_dump())
        session.add(p)
    else:
        for k, v in req.model_dump().items():
            setattr(p, k, v)
    await session.commit()
    await session.refresh(p)
    return ProfileOut.model_validate(p, from_attributes=True)
