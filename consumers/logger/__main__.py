"""Logger consumer — structured-log every event from all topics."""
from __future__ import annotations

import json

from consumers._common import init_telemetry, kafka_servers, setup_logging
from libs.events import Envelope, Topic
from libs.events.consumer import EventConsumer
from libs.events.schemas import EventPayload

log = setup_logging("consumer.logger")
init_telemetry("consumer-logger", metrics_port=9100)


def handle(env: Envelope[EventPayload]) -> None:
    log.info(
        "event %s",
        json.dumps(
            {
                "event_id": str(env.event_id),
                "trace_id": str(env.trace_id),
                "event_type": env.event_type,
                "occurred_at": env.occurred_at.isoformat(),
                "payload": env.payload.model_dump(mode="json"),
            }
        ),
    )


def main() -> None:
    consumer = EventConsumer(
        kafka_servers(),
        group_id="logger",
        topics=[
            Topic.USER_REGISTERED,
            Topic.JOB_APPLICATION_SUBMITTED,
            Topic.JOB_APPLICATION_STATUS_CHANGED,
        ],
    )
    consumer.run(handle)


if __name__ == "__main__":
    main()
