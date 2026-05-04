from __future__ import annotations

import asyncio
import logging
from uuid import UUID

import redis.asyncio as redis

from services.notification.app.ws.manager import manager

log = logging.getLogger("notification.redis_bus")


def channel_for(user_id: UUID) -> str:
    return f"ws:user:{user_id}"


class RedisFanout:
    """Per-user Redis pub/sub subscriptions, fanned out to local sockets."""

    def __init__(self, url: str) -> None:
        self._client = redis.from_url(url, decode_responses=True)
        self._tasks: dict[UUID, asyncio.Task] = {}

    async def publish(self, user_id: UUID, message: str) -> None:
        await self._client.publish(channel_for(user_id), message)

    async def subscribe_user(self, user_id: UUID) -> None:
        if user_id in self._tasks:
            return
        self._tasks[user_id] = asyncio.create_task(self._listen(user_id))

    async def unsubscribe_user(self, user_id: UUID) -> None:
        task = self._tasks.pop(user_id, None)
        if task:
            task.cancel()

    async def _listen(self, user_id: UUID) -> None:
        pubsub = self._client.pubsub()
        await pubsub.subscribe(channel_for(user_id))
        try:
            async for msg in pubsub.listen():
                if msg.get("type") != "message":
                    continue
                data = msg.get("data")
                if isinstance(data, str):
                    await manager.broadcast_to_user(user_id, data)
        except asyncio.CancelledError:
            pass
        except Exception:
            log.exception("Redis listener crashed for user %s", user_id)
        finally:
            try:
                await pubsub.unsubscribe(channel_for(user_id))
                await pubsub.close()
            except Exception:
                pass

    async def close(self) -> None:
        for t in list(self._tasks.values()):
            t.cancel()
        self._tasks.clear()
        await self._client.close()
