from datetime import datetime, timezone
from typing import Generic, TypeVar
from uuid import UUID, uuid4

from pydantic import BaseModel, Field

from libs.events.schemas import EventPayload

T = TypeVar("T", bound=EventPayload)


class Envelope(BaseModel, Generic[T]):
    """Wraps every event with metadata for tracing, dedupe, and routing."""

    event_id: UUID = Field(default_factory=uuid4)
    trace_id: UUID = Field(default_factory=uuid4)
    occurred_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    event_type: str
    payload: T
    # W3C TraceContext carrier captured at enqueue time. Lets the consumer
    # continue the trace started by the producing HTTP request.
    otel_carrier: dict[str, str] | None = None

    @classmethod
    def wrap(
        cls,
        payload: T,
        *,
        trace_id: UUID | None = None,
        otel_carrier: dict[str, str] | None = None,
    ) -> "Envelope[T]":
        return cls(
            event_type=payload.event_type,
            payload=payload,
            trace_id=trace_id or uuid4(),
            otel_carrier=otel_carrier,
        )

    def to_json_bytes(self) -> bytes:
        return self.model_dump_json().encode("utf-8")

    @classmethod
    def from_json_bytes(cls, raw: bytes) -> "Envelope[EventPayload]":
        return cls.model_validate_json(raw)
