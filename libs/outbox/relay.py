from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Type

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from confluent_kafka import Producer

from libs.metrics.outbox import OUTBOX_PENDING, OUTBOX_PUBLISHED
from libs.outbox.mixin import OutboxMixin
from libs.telemetry.propagation import carrier_to_kafka_headers

log = logging.getLogger("outbox.relay")


class OutboxRelay:
    """Background task that publishes unsent outbox rows to Kafka.

    Selects with ``FOR UPDATE SKIP LOCKED`` so multiple service replicas can run
    the relay safely. A row is marked ``published_at`` only after Kafka flushes
    successfully — at-least-once delivery; consumers must dedupe by ``event_id``.
    The W3C trace context stored in ``payload['otel_carrier']`` is emitted as
    Kafka headers so the consumer can continue the trace.
    """

    def __init__(
        self,
        session_factory: async_sessionmaker[AsyncSession],
        outbox_cls: Type[OutboxMixin],
        kafka_bootstrap: str,
        client_id: str,
        *,
        batch_size: int = 100,
        idle_sleep_seconds: float = 1.0,
    ) -> None:
        self._session_factory = session_factory
        self._outbox = outbox_cls
        self._batch_size = batch_size
        self._idle_sleep = idle_sleep_seconds
        self._producer = Producer(
            {
                "bootstrap.servers": kafka_bootstrap,
                "client.id": client_id,
                "enable.idempotence": True,
                "acks": "all",
                "linger.ms": 10,
            }
        )
        self._client_id = client_id
        self._task: asyncio.Task | None = None
        self._stop = asyncio.Event()

    def start(self) -> None:
        if self._task is not None:
            return
        self._task = asyncio.create_task(self._loop(), name="outbox-relay")

    async def stop(self) -> None:
        self._stop.set()
        if self._task is not None:
            try:
                await asyncio.wait_for(self._task, timeout=10.0)
            except asyncio.TimeoutError:
                self._task.cancel()
        self._producer.flush(5.0)

    async def _loop(self) -> None:
        log.info("Outbox relay started.")
        while not self._stop.is_set():
            try:
                published = await self._tick()
            except Exception:
                log.exception("Outbox relay tick failed; backing off.")
                await asyncio.sleep(self._idle_sleep)
                continue
            if published == 0:
                try:
                    await asyncio.wait_for(self._stop.wait(), timeout=self._idle_sleep)
                except asyncio.TimeoutError:
                    pass
        log.info("Outbox relay stopped.")

    async def _tick(self) -> int:
        async with self._session_factory() as session:
            stmt = (
                select(self._outbox)
                .where(self._outbox.published_at.is_(None))
                .order_by(self._outbox.created_at)
                .limit(self._batch_size)
                .with_for_update(skip_locked=True)
            )
            res = await session.execute(stmt)
            rows = list(res.scalars())
            if not rows:
                return 0

            for r in rows:
                payload = r.payload
                carrier = payload.get("otel_carrier") if isinstance(payload, dict) else None
                headers: list[tuple[str, bytes]] = [
                    ("event_type", r.event_type.encode("utf-8")),
                    ("event_id", str(r.id).encode("utf-8")),
                ]
                headers.extend(carrier_to_kafka_headers(carrier))
                self._producer.produce(
                    topic=r.topic,
                    value=json.dumps(payload).encode("utf-8"),
                    key=r.key.encode("utf-8") if r.key else None,
                    headers=headers,
                )
            outstanding = self._producer.flush(10.0)
            if outstanding > 0:
                log.warning("Kafka flush left %d messages outstanding; will retry.", outstanding)
                await session.rollback()
                return 0

            now = datetime.now(timezone.utc)
            for r in rows:
                r.published_at = now
                OUTBOX_PUBLISHED.labels(service=self._client_id, topic=r.topic).inc()
            await session.commit()

            pending = await session.scalar(
                select(func.count())
                .select_from(self._outbox)
                .where(self._outbox.published_at.is_(None))
            )
            OUTBOX_PENDING.labels(service=self._client_id).set(pending or 0)

            log.info("Outbox relay published %d events.", len(rows))
            return len(rows)
