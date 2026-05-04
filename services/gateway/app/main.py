from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware

from libs.auth import JWKSVerifier
from libs.metrics import instrument_metrics
from libs.telemetry import setup_tracing
from libs.telemetry.instrumentation import instrument_fastapi, instrument_httpx
from services.gateway.app.config import get_settings
from services.gateway.app.proxy import proxy

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("gateway")

s = get_settings()
setup_tracing(s.service_name)
instrument_httpx()  # propagates W3C trace context to upstream services
app = FastAPI(title=s.service_name)
instrument_fastapi(app)
instrument_metrics(app, service_name="gateway")

verifier = JWKSVerifier(jwks_url=s.auth_jwks_url, issuer=s.jwt_issuer, audience=s.jwt_audience)

_buckets: dict[str, deque[float]] = defaultdict(deque)


def _rate_limit(key: str) -> None:
    now = time.time()
    window = 60.0
    bucket = _buckets[key]
    while bucket and bucket[0] < now - window:
        bucket.popleft()
    if len(bucket) >= s.rate_limit_per_minute:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Rate limit exceeded")
    bucket.append(now)


async def _verified_user_headers(request: Request) -> dict[str, str]:
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        return {}
    token = auth.split(" ", 1)[1]
    try:
        claims = await verifier.verify_access_token(token)
    except Exception:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    return {
        "x-user-id": str(UUID(claims["sub"])),
        "x-user-email": claims.get("email", ""),
    }


class TraceAndRateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.method == "OPTIONS":
            return await call_next(request)
        trace_id = request.headers.get("x-trace-id") or str(uuid4())
        request.state.trace_id = trace_id
        _rate_limit(request.client.host if request.client else "unknown")
        response = await call_next(request)
        response.headers["x-trace-id"] = trace_id
        return response


# Order matters: the LAST add_middleware call is the OUTERMOST layer.
# CORS must be outermost so it can short-circuit preflight before rate-limit/auth.
app.add_middleware(TraceAndRateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=s.cors_origins_list,
    allow_credentials=s.cors_allow_credentials,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["authorization", "content-type", "x-trace-id"],
    expose_headers=["x-trace-id"],
    max_age=600,
)


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.api_route("/auth/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def auth_proxy(path: str, request: Request):
    return await proxy(
        request,
        s.auth_upstream,
        f"/auth/{path}",
        extra_headers={"x-trace-id": request.state.trace_id},
    )


@app.api_route("/jobs/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def jobs_proxy(path: str, request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.jobs_upstream,
        f"/jobs/{path}",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


@app.api_route("/applications/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def applications_proxy(path: str, request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.jobs_upstream,
        f"/applications/{path}",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


@app.get("/jobs")
async def jobs_root(request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.jobs_upstream,
        "/jobs",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


@app.get("/applications")
async def applications_root(request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.jobs_upstream,
        "/applications",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


@app.get("/saved")
async def saved_root(request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.jobs_upstream,
        "/saved",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


# Profile + notifications live on the Auth service.
@app.api_route("/profile", methods=["GET", "PUT"])
async def profile_root(request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.auth_upstream,
        "/profile",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


@app.api_route("/notifications", methods=["GET"])
async def notifications_root(request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.auth_upstream,
        "/notifications",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


@app.api_route("/notifications/{path:path}", methods=["GET", "POST"])
async def notifications_proxy(path: str, request: Request):
    user_headers = await _verified_user_headers(request)
    return await proxy(
        request,
        s.auth_upstream,
        f"/notifications/{path}",
        extra_headers={"x-trace-id": request.state.trace_id, **user_headers},
    )


# Companies — public, no auth required.
@app.get("/companies")
async def companies_root(request: Request):
    return await proxy(
        request,
        s.jobs_upstream,
        "/companies",
        extra_headers={"x-trace-id": request.state.trace_id},
    )


@app.api_route("/companies/{path:path}", methods=["GET"])
async def companies_proxy(path: str, request: Request):
    return await proxy(
        request,
        s.jobs_upstream,
        f"/companies/{path}",
        extra_headers={"x-trace-id": request.state.trace_id},
    )
