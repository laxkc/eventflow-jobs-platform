"""Auth domain events — enqueued into the outbox in the same transaction as the
domain write. The outbox relay (started in lifespan) publishes them to Kafka
asynchronously."""
from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from libs.events import Topic, UserRegistered
from libs.outbox.enqueue import enqueue
from services.auth.app.models import Outbox


def enqueue_user_registered(
    session: AsyncSession,
    user_id: UUID,
    email: str,
    registered_at: datetime,
) -> None:
    payload = UserRegistered(user_id=user_id, email=email, registered_at=registered_at)
    enqueue(session, Outbox, Topic.USER_REGISTERED, payload, key=user_id)
