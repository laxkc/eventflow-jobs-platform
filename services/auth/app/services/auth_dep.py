from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, Request, status

from services.auth.app.services.tokens import decode_token


def current_user_id(request: Request) -> UUID:
    """Resolve the user id either from a gateway-injected header or the bearer token."""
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
        claims = decode_token(token, expected_type="access")
    except Exception:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    return UUID(claims["sub"])
