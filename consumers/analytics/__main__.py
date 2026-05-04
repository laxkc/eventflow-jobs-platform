"""Analytics consumer — counts events per type. Replace with warehouse sink later."""
from __future__ import annotations

from collections import Counter

from consumers._common import init_telemetry, kafka_servers, setup_logging
from libs.events import Envelope, Topic
from libs.events.consumer import EventConsumer
from libs.events.schemas import EventPayload

log = setup_logging("consumer.analytics")
init_telemetry("consumer-analytics", metrics_port=9102)
counts: Counter[str] = Counter()


def handle(env: Envelope[EventPayload]) -> None:
    counts[env.event_type] += 1
    if sum(counts.values()) % 10 == 0:
        log.info("counts=%s", dict(counts))


def main() -> None:
    consumer = EventConsumer(
        kafka_servers(),
        group_id="analytics",
        topics=[
            Topic.USER_REGISTERED,
            Topic.JOB_APPLICATION_SUBMITTED,
            Topic.JOB_APPLICATION_STATUS_CHANGED,
        ],
    )
    consumer.run(handle)


if __name__ == "__main__":
    main()
