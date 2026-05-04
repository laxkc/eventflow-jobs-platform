"""Notifications consumer — persist user-facing events into postgres-auth so the
``/notifications`` inbox can list them.

Subscribes to user.registered, job.application.submitted, job.application.status_changed.
For each event with a ``user_id``, inserts one row keyed to that user with a
denormalised JSON payload that the UI can render directly.
"""
from __future__ import annotations

import os
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.dialects.postgresql import insert as pg_insert

from consumers._common import init_telemetry, kafka_servers, setup_logging
from libs.events import (
    Envelope,
    JobApplicationStatusChanged,
    JobApplicationSubmitted,
    Topic,
    UserRegistered,
)
from libs.events.consumer import EventConsumer
from libs.events.schemas import EventPayload
from services.auth.app.models import Notification

log = setup_logging("consumer.notifications")
init_telemetry("consumer-notifications", metrics_port=9103)

# Sync engine — this consumer is a simple background loop, no async needed.
_db_url = (
    os.environ.get("AUTH_DATABASE_URL_SYNC")
    or os.environ.get("AUTH_DATABASE_URL", "postgresql+asyncpg://auth:auth@localhost:5433/auth")
).replace("+asyncpg", "+psycopg2")
# Fall back to psycopg if psycopg2 isn't installed.
try:
    _engine = create_engine(_db_url, future=True)
    with _engine.connect():
        pass
except Exception:
    _db_url = _db_url.replace("+psycopg2", "+psycopg")
    _engine = create_engine(_db_url, future=True)


def _payload_for(env: Envelope[EventPayload]) -> dict:
    """Denormalise the event into a UI-friendly payload."""
    p = env.payload
    if isinstance(p, UserRegistered):
        return {"email": p.email}
    if isinstance(p, JobApplicationSubmitted):
        return {
            "application_id": str(p.application_id),
            "job_id": str(p.job_id),
        }
    if isinstance(p, JobApplicationStatusChanged):
        return {
            "application_id": str(p.application_id),
            "job_id": str(p.job_id),
            "old_status": p.old_status,
            "new_status": p.new_status,
        }
    return p.model_dump(mode="json")


def handle(env: Envelope[EventPayload]) -> None:
    user_id = getattr(env.payload, "user_id", None)
    if user_id is None:
        return
    stmt = pg_insert(Notification.__table__).values(
        id=uuid4(),
        user_id=user_id,
        event_type=env.event_type,
        payload=_payload_for(env),
    )
    with _engine.begin() as conn:
        conn.execute(stmt)


def main() -> None:
    consumer = EventConsumer(
        kafka_servers(),
        group_id="notifications",
        topics=[
            Topic.USER_REGISTERED,
            Topic.JOB_APPLICATION_SUBMITTED,
            Topic.JOB_APPLICATION_STATUS_CHANGED,
        ],
    )
    consumer.run(handle)


if __name__ == "__main__":
    main()
