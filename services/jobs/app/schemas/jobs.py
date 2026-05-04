from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CompanyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    slug: str
    name: str
    logo_url: str | None = None
    website: str | None = None
    size: str | None = None
    industry: str | None = None
    description_md: str = ""


class JobCardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    location: str
    work_mode: str
    employment_type: str
    level: str
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str = "USD"
    tags: list[str] = []
    created_at: datetime
    company: CompanyOut


class JobOut(JobCardOut):
    description_md: str = ""
    requirements_md: str = ""
    benefits_md: str = ""
    status: str
    expires_at: datetime | None = None


class JobMini(BaseModel):
    """Just enough to render an application card."""

    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    location: str
    work_mode: str
    company: CompanyOut


class JobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    company_id: UUID
    location: str = ""
    work_mode: str = "remote"
    employment_type: str = "full_time"
    level: str = "mid"
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str = "USD"
    tags: list[str] = []
    description_md: str = ""
    requirements_md: str = ""
    benefits_md: str = ""


class StatusHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    from_status: str | None = None
    to_status: str
    changed_at: datetime


class ApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    user_id: UUID
    job_id: UUID
    status: str
    cover_letter: str = ""
    created_at: datetime
    job: JobMini | None = None


class ApplicationDetailOut(ApplicationOut):
    history: list[StatusHistoryOut] = []


class StatusChangeRequest(BaseModel):
    status: str


class ApplyRequest(BaseModel):
    cover_letter: str = ""


class SavedJobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    job_id: UUID
    saved_at: datetime
    job: JobCardOut
