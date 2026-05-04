from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from libs.metrics import instrument_metrics
from libs.telemetry import setup_tracing
from libs.telemetry.instrumentation import instrument_fastapi, instrument_httpx
from services.notification.app.config import get_settings
from services.notification.app.kafka_bridge import KafkaBridge
from services.notification.app.ws.redis_bus import RedisFanout
from services.notification.app.ws.router import router as ws_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    fanout = RedisFanout(s.redis_url)
    app.state.fanout = fanout

    loop = asyncio.get_running_loop()
    bridge = KafkaBridge(fanout, loop)
    bridge.start()
    app.state.bridge = bridge

    try:
        yield
    finally:
        await fanout.close()


def create_app() -> FastAPI:
    s = get_settings()
    setup_tracing(s.service_name)
    instrument_httpx()
    app = FastAPI(title=s.service_name, lifespan=lifespan)
    instrument_fastapi(app)
    instrument_metrics(app, service_name="notification")
    app.include_router(ws_router)

    @app.get("/healthz")
    def healthz() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
