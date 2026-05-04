"""Standalone Prometheus HTTP server for non-FastAPI processes (consumers)."""
from __future__ import annotations

import logging
import os

from prometheus_client import start_http_server

log = logging.getLogger("metrics.standalone")


def start_metrics_server(port: int | None = None) -> None:
    """Start a tiny HTTP server exposing ``/metrics`` on the given port.

    Reads ``METRICS_PORT`` from the environment if ``port`` is not provided.
    No-ops if neither is set or the port is 0.
    """
    chosen = port if port is not None else int(os.environ.get("METRICS_PORT") or 0)
    if not chosen:
        return
    start_http_server(chosen)
    log.info("Prometheus metrics server listening on :%d", chosen)
