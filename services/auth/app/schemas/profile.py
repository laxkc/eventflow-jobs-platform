from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    name: str | None = None
    headline: str | None = None
    location: str | None = None
    skills: list[str] = []
    links: dict[str, str] = {}
    updated_at: datetime | None = None


class ProfileIn(BaseModel):
    name: str | None = None
    headline: str | None = None
    location: str | None = None
    skills: list[str] = []
    links: dict[str, str] = {}


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    event_type: str
    payload: dict
    read_at: datetime | None = None
    created_at: datetime
