from __future__ import annotations

import time
from typing import Any

import httpx
from jose import jwt


class JWKSVerifier:
    """Fetches and caches JWKS from the Auth service to verify access tokens."""

    def __init__(
        self,
        jwks_url: str,
        issuer: str,
        audience: str,
        *,
        cache_ttl_seconds: int = 300,
    ) -> None:
        self._url = jwks_url
        self._issuer = issuer
        self._audience = audience
        self._ttl = cache_ttl_seconds
        self._cache: dict[str, Any] | None = None
        self._fetched_at: float = 0.0

    async def _load(self) -> dict[str, Any]:
        if self._cache and (time.time() - self._fetched_at) < self._ttl:
            return self._cache
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(self._url)
            r.raise_for_status()
        self._cache = r.json()
        self._fetched_at = time.time()
        return self._cache

    async def verify_access_token(self, token: str) -> dict[str, Any]:
        jwks = await self._load()
        unverified_header = jwt.get_unverified_header(token)
        kid = unverified_header.get("kid")
        key = next((k for k in jwks["keys"] if k.get("kid") == kid), None)
        if key is None:
            # Force refresh in case keys rotated
            self._cache = None
            jwks = await self._load()
            key = next((k for k in jwks["keys"] if k.get("kid") == kid), None)
        if key is None:
            raise ValueError(f"Unknown kid: {kid!r}")

        claims = jwt.decode(
            token,
            key,
            algorithms=[key.get("alg", "RS256")],
            audience=self._audience,
            issuer=self._issuer,
        )
        if claims.get("type") != "access":
            raise ValueError("Not an access token")
        return claims
