from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from services.jobs.app.db import get_session
from services.jobs.app.models import Company, Job, JobStatus
from services.jobs.app.schemas.jobs import CompanyOut, JobCardOut

router = APIRouter(prefix="/companies", tags=["companies"])


class _CompanyDetail(CompanyOut):
    open_roles: list[JobCardOut] = []


@router.get("", response_model=list[CompanyOut])
async def list_companies(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[CompanyOut]:
    res = await session.execute(select(Company).order_by(Company.name))
    return [CompanyOut.model_validate(c, from_attributes=True) for c in res.scalars()]


@router.get("/{slug}", response_model=_CompanyDetail)
async def get_company(
    slug: str,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> _CompanyDetail:
    res = await session.execute(select(Company).where(Company.slug == slug))
    c = res.scalar_one_or_none()
    if c is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Company not found")

    jobs_res = await session.execute(
        select(Job)
        .where(Job.company_id == c.id, Job.status == JobStatus.PUBLISHED.value)
        .order_by(Job.created_at.desc())
    )
    return _CompanyDetail(
        **CompanyOut.model_validate(c, from_attributes=True).model_dump(),
        open_roles=[JobCardOut.model_validate(j, from_attributes=True) for j in jobs_res.scalars()],
    )
