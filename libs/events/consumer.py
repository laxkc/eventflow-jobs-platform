from __future__ import annotations

import logging
import signal
from collections.abc import Callable, Iterable
from typing import Any

from confluent_kafka import Consumer, KafkaError, KafkaException
from opentelemetry import trace
from opentelemetry.trace import SpanKind

from libs.events.envelope import Envelope
from libs.events.schemas import EventPayload
from libs.events.topics import Topic
from libs.metrics.consumer import CONSUMER_EVENTS, CONSUMER_FAILURES
from libs.telemetry.propagation import extract_context, kafka_headers_to_carrier

log = logging.getLogger(__name__)

Handler = Callable[[Envelope[EventPayload]], None]


class EventConsumer:
    """Typed Kafka consumer that deserializes envelopes and dispatches to a handler.

    Each message is processed inside a span linked to the producing request's
    trace via the W3C ``traceparent`` header.
    """

    def __init__(
        self,
        bootstrap_servers: str,
        group_id: str,
        topics: Iterable[Topic],
        *,
        auto_offset_reset: str = "earliest",
    ) -> None:
        self._topics = [t.value for t in topics]
        self._group_id = group_id
        self._consumer = Consumer(
            {
                "bootstrap.servers": bootstrap_servers,
                "group.id": group_id,
                "auto.offset.reset": auto_offset_reset,
                "enable.auto.commit": False,
            }
        )
        self._tracer = trace.get_tracer(f"consumer.{group_id}")
        self._running = False

    def run(self, handler: Handler) -> None:
        self._consumer.subscribe(self._topics)
        self._running = True
        signal.signal(signal.SIGINT, self._stop)
        signal.signal(signal.SIGTERM, self._stop)
        log.info("Consumer started. group=%s topics=%s", self._group_id, self._topics)

        try:
            while self._running:
                msg = self._consumer.poll(1.0)
                if msg is None:
                    continue
                if msg.error():
                    if msg.error().code() == KafkaError._PARTITION_EOF:
                        continue
                    raise KafkaException(msg.error())
                try:
                    envelope = Envelope.from_json_bytes(msg.value())
                except Exception:
                    log.exception("Failed to decode message; skipping. topic=%s", msg.topic())
                    self._consumer.commit(message=msg, asynchronous=False)
                    continue

                carrier = kafka_headers_to_carrier(msg.headers())
                ctx = extract_context(carrier)
                span_name = f"consume {msg.topic()}"
                with self._tracer.start_as_current_span(
                    span_name,
                    context=ctx,
                    kind=SpanKind.CONSUMER,
                    attributes={
                        "messaging.system": "kafka",
                        "messaging.destination.name": msg.topic(),
                        "messaging.kafka.consumer.group": self._group_id,
                        "messaging.kafka.partition": msg.partition(),
                        "messaging.kafka.message.offset": msg.offset(),
                        "messaging.message.id": str(envelope.event_id),
                        "event.type": envelope.event_type,
                    },
                ):
                    try:
                        handler(envelope)
                    except Exception:
                        CONSUMER_FAILURES.labels(
                            consumer=self._group_id,
                            topic=msg.topic(),
                            event_type=envelope.event_type,
                        ).inc()
                        log.exception(
                            "Handler error. topic=%s event_id=%s",
                            msg.topic(),
                            envelope.event_id,
                        )
                        # In phase 1 we just log; DLQ wiring lives in the email consumer.
                        continue
                    CONSUMER_EVENTS.labels(
                        consumer=self._group_id,
                        topic=msg.topic(),
                        event_type=envelope.event_type,
                    ).inc()
                    self._consumer.commit(message=msg, asynchronous=False)
        finally:
            self._consumer.close()
            log.info("Consumer stopped.")

    def _stop(self, *_: Any) -> None:
        self._running = False
