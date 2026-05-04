"""Jobs domain events — enqueued into the outbox in the same transaction as the
domain write. The outbox relay publishes them to Kafka asynchronously."""
from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from libs.events import (
    JobApplicationStatusChanged,
    JobApplicationSubmitted,
    Topic,
)
from libs.outbox.enqueue import enqueue
from services.jobs.app.models import Outbox


def enqueue_application_submitted(
    session: AsyncSession,
    application_id: UUID,
    user_id: UUID,
    job_id: UUID,
    submitted_at: datetime,
) -> None:
    payload = JobApplicationSubmitted(
        application_id=application_id,
        user_id=user_id,
        job_id=job_id,
        submitted_at=submitted_at,
    )
    enqueue(session, Outbox, Topic.JOB_APPLICATION_SUBMITTED, payload, key=user_id)


def enqueue_application_status_changed(
    session: AsyncSession,
    application_id: UUID,
    user_id: UUID,
    job_id: UUID,
    old_status: str,
    new_status: str,
    changed_at: datetime,
) -> None:
    payload = JobApplicationStatusChanged(
        application_id=application_id,
        user_id=user_id,
        job_id=job_id,
        old_status=old_status,
        new_status=new_status,
        changed_at=changed_at,
    )
    enqueue(session, Outbox, Topic.JOB_APPLICATION_STATUS_CHANGED, payload, key=user_id)
