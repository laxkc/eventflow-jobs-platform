from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class _Base(BaseModel):
    model_config = ConfigDict(frozen=True)


class UserRegistered(_Base):
    event_type: Literal["user.registered"] = "user.registered"
    user_id: UUID
    email: str
    registered_at: datetime


class JobApplicationSubmitted(_Base):
    event_type: Literal["job.application.submitted"] = "job.application.submitted"
    application_id: UUID
    user_id: UUID
    job_id: UUID
    submitted_at: datetime


class JobApplicationStatusChanged(_Base):
    event_type: Literal["job.application.status_changed"] = "job.application.status_changed"
    application_id: UUID
    user_id: UUID
    job_id: UUID
    old_status: str
    new_status: str
    changed_at: datetime


EventPayload = UserRegistered | JobApplicationSubmitted | JobApplicationStatusChanged
