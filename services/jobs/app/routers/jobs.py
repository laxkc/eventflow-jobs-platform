from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from services.jobs.app.db import get_session
from services.jobs.app.models import Job, JobStatus
from services.jobs.app.schemas.jobs import JobCardOut, JobCreate, JobOut

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.get("", response_model=list[JobCardOut])
async def list_jobs(
    session: Annotated[AsyncSession, Depends(get_session)],
    q: str | None = Query(None, description="full-text-ish search on title + tags"),
    level: list[str] = Query(default_factory=list),
    work_mode: list[str] = Query(default_factory=list),
    tag: list[str] = Query(default_factory=list),
    salary_min: int | None = Query(None, ge=0),
    sort: str = Query("newest", pattern="^(newest|salary_desc)$"),
    limit: int = Query(50, ge=1, le=200),
) -> list[JobCardOut]:
    stmt = select(Job).where(Job.status == JobStatus.PUBLISHED.value)

    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(
            or_(
                Job.title.ilike(like),
                Job.location.ilike(like),
                Job.tags.any(q.lower()),
            )
        )
    if level:
        stmt = stmt.where(Job.level.in_(level))
    if work_mode:
        stmt = stmt.where(Job.work_mode.in_(work_mode))
    if tag:
        stmt = stmt.where(and_(*[Job.tags.any(t) for t in tag]))
    if salary_min is not None:
        stmt = stmt.where(Job.salary_max >= salary_min)

    if sort == "salary_desc":
        stmt = stmt.order_by(Job.salary_max.desc().nullslast(), Job.created_at.desc())
    else:
        stmt = stmt.order_by(Job.created_at.desc())

    res = await session.execute(stmt.limit(limit))
    return [JobCardOut.model_validate(j, from_attributes=True) for j in res.scalars().unique()]


@router.post("", response_model=JobOut, status_code=status.HTTP_201_CREATED)
async def create_job(
    req: JobCreate,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> JobOut:
    job = Job(**req.model_dump())
    session.add(job)
    await session.commit()
    await session.refresh(job)
    return JobOut.model_validate(job, from_attributes=True)


@router.get("/{job_id}", response_model=JobOut)
async def get_job(
    job_id: UUID,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> JobOut:
    job = await session.get(Job, job_id)
    if job is None or job.status == JobStatus.DRAFT.value:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    return JobOut.model_validate(job, from_attributes=True)
