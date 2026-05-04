from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from services.jobs.app.db import get_session
from services.jobs.app.events import (
    enqueue_application_status_changed,
    enqueue_application_submitted,
)
from services.jobs.app.models import (
    Application,
    ApplicationStatus,
    ApplicationStatusHistory,
    Job,
)
from services.jobs.app.schemas.jobs import (
    ApplicationDetailOut,
    ApplicationOut,
    ApplyRequest,
    StatusChangeRequest,
)
from services.jobs.app.services.auth_dep import current_user_id

router = APIRouter(tags=["applications"])


@router.post(
    "/jobs/{job_id}/apply",
    response_model=ApplicationOut,
    status_code=status.HTTP_201_CREATED,
)
async def apply_to_job(
    job_id: UUID,
    req: ApplyRequest,
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ApplicationOut:
    job = await session.get(Job, job_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")

    application = Application(
        user_id=user_id,
        job_id=job_id,
        status=ApplicationStatus.SUBMITTED.value,
        cover_letter=req.cover_letter,
    )
    session.add(application)
    try:
        await session.flush()
        session.add(
            ApplicationStatusHistory(
                application_id=application.id,
                from_status=None,
                to_status=ApplicationStatus.SUBMITTED.value,
                changed_by=user_id,
            )
        )
        enqueue_application_submitted(
            session, application.id, application.user_id, application.job_id, application.created_at
        )
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Already applied to this job")

    await session.refresh(application)
    return ApplicationOut.model_validate(application, from_attributes=True)


@router.get("/applications", response_model=list[ApplicationOut])
async def list_my_applications(
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[ApplicationOut]:
    res = await session.execute(
        select(Application, Job)
        .join(Job, Job.id == Application.job_id)
        .where(Application.user_id == user_id)
        .options(selectinload(Job.company))
        .order_by(Application.created_at.desc())
    )
    out: list[ApplicationOut] = []
    for app_row, job in res.all():
        out.append(
            ApplicationOut.model_validate(
                {**app_row.__dict__, "job": job},
                from_attributes=True,
            )
        )
    return out


@router.get("/applications/{application_id}", response_model=ApplicationDetailOut)
async def get_application(
    application_id: UUID,
    user_id: Annotated[UUID, Depends(current_user_id)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ApplicationDetailOut:
    res = await session.execute(
        select(Application)
        .where(Application.id == application_id, Application.user_id == user_id)
        .options(selectinload(Application.history))
    )
    app_row = res.scalar_one_or_none()
    if app_row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")
    job = await session.get(Job, app_row.job_id)
    return ApplicationDetailOut.model_validate(
        {**app_row.__dict__, "job": job, "history": app_row.history},
        from_attributes=True,
    )


@router.patch("/applications/{application_id}/status", response_model=ApplicationOut)
async def change_application_status(
    application_id: UUID,
    req: StatusChangeRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ApplicationOut:
    if req.status not in {s.value for s in ApplicationStatus}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid status")

    app_row = await session.get(Application, application_id)
    if app_row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")

    old = app_row.status
    if old == req.status:
        return ApplicationOut.model_validate(app_row, from_attributes=True)

    app_row.status = req.status
    session.add(
        ApplicationStatusHistory(
            application_id=app_row.id,
            from_status=old,
            to_status=app_row.status,
        )
    )
    enqueue_application_status_changed(
        session,
        app_row.id,
        app_row.user_id,
        app_row.job_id,
        old,
        app_row.status,
        app_row.created_at,
    )
    await session.commit()
    await session.refresh(app_row)
    return ApplicationOut.model_validate(app_row, from_attributes=True)
