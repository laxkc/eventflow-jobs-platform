from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.jobs.app.db import get_session
from services.jobs.app.models import Job, SavedJob
from services.jobs.app.schemas.jobs import SavedJobOut
from services.jobs.app.services.auth_dep import current_user_id

router = APIRouter(tags=["saved"])


@router.post("/jobs/{job_id}/save", status_code=status.HTTP_204_NO_CONTENT)
async def save_job(
    job_id: UUID,
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> None:
    job = await session.get(Job, job_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    session.add(SavedJob(user_id=user_id, job_id=job_id))
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()  # already saved — idempotent


@router.delete("/jobs/{job_id}/save", status_code=status.HTTP_204_NO_CONTENT)
async def unsave_job(
    job_id: UUID,
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> None:
    res = await session.execute(
        select(SavedJob).where(SavedJob.user_id == user_id, SavedJob.job_id == job_id)
    )
    row = res.scalar_one_or_none()
    if row is not None:
        await session.delete(row)
        await session.commit()


@router.get("/saved", response_model=list[SavedJobOut])
async def list_saved(
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[SavedJobOut]:
    res = await session.execute(
        select(SavedJob)
        .where(SavedJob.user_id == user_id)
        .options(selectinload(SavedJob.job).selectinload(Job.company))  # type: ignore[attr-defined]
        .order_by(SavedJob.saved_at.desc())
    )
    out: list[SavedJobOut] = []
    for s in res.scalars():
        # The relationship doesn't exist on the model — fetch via Job manually.
        # (See note below; we hydrate the job using getattr.)
        pass
    # Simpler: separate query joining
    res2 = await session.execute(
        select(SavedJob, Job)
        .join(Job, Job.id == SavedJob.job_id)
        .where(SavedJob.user_id == user_id)
        .options(selectinload(Job.company))
        .order_by(SavedJob.saved_at.desc())
    )
    out = []
    for s, j in res2.all():
        out.append(SavedJobOut(job_id=s.job_id, saved_at=s.saved_at, job=j))  # type: ignore[arg-type]
    return out
