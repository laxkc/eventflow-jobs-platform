from __future__ import annotations

import asyncio
from collections import defaultdict
from uuid import UUID

from fastapi import WebSocket


class ConnectionManager:
    """In-process registry of WebSocket connections per user_id."""

    def __init__(self) -> None:
        self._sockets: dict[UUID, set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def add(self, user_id: UUID, ws: WebSocket) -> None:
        async with self._lock:
            self._sockets[user_id].add(ws)

    async def remove(self, user_id: UUID, ws: WebSocket) -> bool:
        async with self._lock:
            self._sockets[user_id].discard(ws)
            empty = not self._sockets[user_id]
            if empty:
                self._sockets.pop(user_id, None)
            return empty

    async def broadcast_to_user(self, user_id: UUID, message: str) -> None:
        async with self._lock:
            sockets = list(self._sockets.get(user_id, ()))
        for ws in sockets:
            try:
                await ws.send_text(message)
            except Exception:
                # Best-effort; the WS handler will clean up on close.
                pass


manager = ConnectionManager()
