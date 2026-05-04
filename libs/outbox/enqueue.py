from __future__ import annotations

from typing import TYPE_CHECKING, Type
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from libs.events import Envelope, Topic
from libs.events.schemas import EventPayload
from libs.telemetry.propagation import current_carrier

if TYPE_CHECKING:
    from libs.outbox.mixin import OutboxMixin


def enqueue(
    session: AsyncSession,
    outbox_cls: Type["OutboxMixin"],
    topic: Topic,
    payload: EventPayload,
    *,
    key: str | UUID | None = None,
    trace_id: UUID | None = None,
) -> None:
    """Insert an envelope into the service's outbox in the current transaction.

    The active OTel span context is captured into the envelope's ``otel_carrier``
    so the consumer (which runs in another process) can continue the trace.
    """
    envelope = Envelope.wrap(payload, trace_id=trace_id, otel_carrier=current_carrier())
    row = outbox_cls(
        id=envelope.event_id,
        topic=topic.value,
        key=str(key) if key is not None else None,
        event_type=payload.event_type,
        payload=envelope.model_dump(mode="json"),
    )
    session.add(row)
