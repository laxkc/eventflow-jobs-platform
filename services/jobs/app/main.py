from contextlib import asynccontextmanager

from fastapi import FastAPI

from libs.metrics import instrument_metrics
from libs.outbox import OutboxRelay
from libs.telemetry import setup_tracing
from libs.telemetry.instrumentation import (
    instrument_fastapi,
    instrument_httpx,
    instrument_sqlalchemy,
)
from services.jobs.app.config import get_settings
from services.jobs.app.db import SessionLocal, engine
from services.jobs.app.models import Outbox
from services.jobs.app.routers.applications import router as applications_router
from services.jobs.app.routers.companies import router as companies_router
from services.jobs.app.routers.jobs import router as jobs_router
from services.jobs.app.routers.saved import router as saved_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    relay = OutboxRelay(
        session_factory=SessionLocal,
        outbox_cls=Outbox,
        kafka_bootstrap=s.kafka_bootstrap_servers,
        client_id=s.service_name,
    )
    relay.start()
    app.state.relay = relay
    try:
        yield
    finally:
        await relay.stop()


def create_app() -> FastAPI:
    s = get_settings()
    setup_tracing(s.service_name)
    instrument_httpx()
    instrument_sqlalchemy(engine)
    app = FastAPI(title=s.service_name, lifespan=lifespan)
    instrument_fastapi(app)
    instrument_metrics(app, service_name="jobs")
    app.include_router(jobs_router)
    app.include_router(applications_router)
    app.include_router(saved_router)
    app.include_router(companies_router)

    @app.get("/healthz")
    def healthz() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
