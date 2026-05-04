"""Kafka -> Redis bridge: each event is fanned out to the matching user's WS channel."""
from __future__ import annotations

import asyncio
import logging
from threading import Thread

from libs.events import Envelope, Topic
from libs.events.consumer import EventConsumer
from libs.events.schemas import EventPayload
from services.notification.app.config import get_settings
from services.notification.app.ws.redis_bus import RedisFanout

log = logging.getLogger("notification.kafka_bridge")


class KafkaBridge:
    def __init__(self, fanout: RedisFanout, loop: asyncio.AbstractEventLoop) -> None:
        self._fanout = fanout
        self._loop = loop
        self._thread: Thread | None = None

    def start(self) -> None:
        self._thread = Thread(target=self._run, name="kafka-bridge", daemon=True)
        self._thread.start()

    def _run(self) -> None:
        s = get_settings()
        consumer = EventConsumer(
            s.kafka_bootstrap_servers,
            group_id=f"notification-{id(self):x}",  # one group per replica
            topics=[
                Topic.USER_REGISTERED,
                Topic.JOB_APPLICATION_SUBMITTED,
                Topic.JOB_APPLICATION_STATUS_CHANGED,
            ],
        )
        consumer.run(self._handle)

    def _handle(self, env: Envelope[EventPayload]) -> None:
        payload = env.payload
        user_id = getattr(payload, "user_id", None)
        if user_id is None:
            return
        message = env.model_dump_json()
        # Schedule the publish on the FastAPI event loop (Redis client lives there).
        asyncio.run_coroutine_threadsafe(self._fanout.publish(user_id, message), self._loop)
