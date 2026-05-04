from __future__ import annotations

from functools import lru_cache
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status

from libs.auth import JWKSVerifier
from services.jobs.app.config import get_settings


@lru_cache
def _verifier() -> JWKSVerifier:
    s = get_settings()
    return JWKSVerifier(jwks_url=s.auth_jwks_url, issuer=s.jwt_issuer, audience=s.jwt_audience)


async def current_user_id(request: Request) -> UUID:
    # If a Gateway already verified, prefer the trusted header.
    forwarded = request.headers.get("x-user-id")
    if forwarded:
        try:
            return UUID(forwarded)
        except ValueError:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Bad X-User-Id header")

    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    token = auth.split(" ", 1)[1]
    try:
        claims = await _verifier().verify_access_token(token)
    except Exception:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    return UUID(claims["sub"])


CurrentUser = Depends(current_user_id)
