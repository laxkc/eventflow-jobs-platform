from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

from confluent_kafka import Producer

from libs.events.envelope import Envelope
from libs.events.schemas import EventPayload
from libs.events.topics import Topic

log = logging.getLogger(__name__)


class EventProducer:
    """Thin typed wrapper around confluent-kafka Producer."""

    def __init__(self, bootstrap_servers: str, client_id: str) -> None:
        self._producer = Producer(
            {
                "bootstrap.servers": bootstrap_servers,
                "client.id": client_id,
                "enable.idempotence": True,
                "acks": "all",
                "linger.ms": 10,
            }
        )

    def publish(
        self,
        topic: Topic,
        payload: EventPayload,
        *,
        key: str | UUID | None = None,
        trace_id: UUID | None = None,
    ) -> None:
        envelope = Envelope.wrap(payload, trace_id=trace_id)
        headers: list[tuple[str, bytes]] = [
            ("event_type", payload.event_type.encode("utf-8")),
            ("trace_id", str(envelope.trace_id).encode("utf-8")),
            ("event_id", str(envelope.event_id).encode("utf-8")),
        ]
        self._producer.produce(
            topic=topic.value,
            value=envelope.to_json_bytes(),
            key=str(key).encode("utf-8") if key else None,
            headers=headers,
            on_delivery=self._on_delivery,
        )
        self._producer.poll(0)

    def flush(self, timeout: float = 5.0) -> int:
        return self._producer.flush(timeout)

    @staticmethod
    def _on_delivery(err: Any, msg: Any) -> None:
        if err is not None:
            log.error("Kafka delivery failed: %s", err)
        else:
            log.debug(
                "Delivered to %s [%d] @ %d",
                msg.topic(),
                msg.partition(),
                msg.offset(),
            )
