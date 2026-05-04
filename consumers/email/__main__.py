"""Email consumer — sends welcome + application-confirmation emails."""
from __future__ import annotations

from collections import OrderedDict
from uuid import UUID

from consumers._common import init_telemetry, kafka_servers, setup_logging
from consumers.email.providers import ConsoleEmailProvider, EmailProvider
from libs.events import (
    Envelope,
    JobApplicationSubmitted,
    Topic,
    UserRegistered,
)
from libs.events.consumer import EventConsumer
from libs.events.schemas import EventPayload

log = setup_logging("consumer.email")
init_telemetry("consumer-email", metrics_port=9101)
provider: EmailProvider = ConsoleEmailProvider()

# Simple LRU dedupe for idempotency. Replace with Redis SET in prod.
_seen: OrderedDict[UUID, None] = OrderedDict()
_MAX_SEEN = 10_000


def _dedupe(event_id: UUID) -> bool:
    if event_id in _seen:
        return True
    _seen[event_id] = None
    if len(_seen) > _MAX_SEEN:
        _seen.popitem(last=False)
    return False


def handle(env: Envelope[EventPayload]) -> None:
    if _dedupe(env.event_id):
        log.debug("Skipping duplicate event %s", env.event_id)
        return

    payload = env.payload
    if isinstance(payload, UserRegistered):
        provider.send(
            to=payload.email,
            subject="Welcome to Jobs Platform",
            body=f"Hi {payload.email}, your account is ready.",
        )
    elif isinstance(payload, JobApplicationSubmitted):
        provider.send(
            to=f"user-{payload.user_id}@example",
            subject="Application received",
            body=f"We received your application {payload.application_id} for job {payload.job_id}.",
        )


def main() -> None:
    consumer = EventConsumer(
        kafka_servers(),
        group_id="email",
        topics=[Topic.USER_REGISTERED, Topic.JOB_APPLICATION_SUBMITTED],
    )
    consumer.run(handle)


if __name__ == "__main__":
    main()
