from __future__ import annotations

import asyncio
import logging
from uuid import UUID

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status

from libs.auth import JWKSVerifier
from services.notification.app.config import get_settings
from services.notification.app.ws.manager import manager

log = logging.getLogger("notification.ws")
router = APIRouter()


def _verifier() -> JWKSVerifier:
    s = get_settings()
    return JWKSVerifier(jwks_url=s.auth_jwks_url, issuer=s.jwt_issuer, audience=s.jwt_audience)


@router.websocket("/ws/updates")
async def ws_updates(websocket: WebSocket, token: str = Query(...)) -> None:
    try:
        claims = await _verifier().verify_access_token(token)
        user_id = UUID(claims["sub"])
    except Exception:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    fanout = websocket.app.state.fanout
    await websocket.accept()
    await manager.add(user_id, websocket)
    await fanout.subscribe_user(user_id)
    log.info("WS connected: user=%s", user_id)

    try:
        s = get_settings()
        while True:
            try:
                # Heartbeat: send a ping every N seconds; client should respond by reading.
                await asyncio.wait_for(websocket.receive_text(), timeout=s.ws_heartbeat_seconds)
            except asyncio.TimeoutError:
                try:
                    await websocket.send_json({"type": "ping"})
                except Exception:
                    break
    except WebSocketDisconnect:
        pass
    finally:
        last = await manager.remove(user_id, websocket)
        if last:
            await fanout.unsubscribe_user(user_id)
        log.info("WS disconnected: user=%s", user_id)
