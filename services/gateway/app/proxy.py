from __future__ import annotations

from typing import Iterable

import httpx
from fastapi import Request, Response

HOP_BY_HOP = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
}


def _filter(headers: Iterable[tuple[str, str]]) -> list[tuple[str, str]]:
    return [(k, v) for k, v in headers if k.lower() not in HOP_BY_HOP]


async def proxy(
    request: Request,
    upstream_base: str,
    upstream_path: str,
    *,
    extra_headers: dict[str, str] | None = None,
) -> Response:
    url = f"{upstream_base.rstrip('/')}{upstream_path}"
    headers = _filter(request.headers.items())
    if extra_headers:
        headers.extend(extra_headers.items())
    body = await request.body()
    async with httpx.AsyncClient(timeout=15.0) as client:
        upstream = await client.request(
            request.method,
            url,
            params=request.query_params,
            content=body,
            headers=headers,
        )
    response_headers = [
        (k, v) for k, v in upstream.headers.items() if k.lower() not in HOP_BY_HOP
    ]
    return Response(
        content=upstream.content,
        status_code=upstream.status_code,
        headers=dict(response_headers),
        media_type=upstream.headers.get("content-type"),
    )
