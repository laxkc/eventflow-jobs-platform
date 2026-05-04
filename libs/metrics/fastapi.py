from __future__ import annotations

from fastapi import FastAPI
from prometheus_fastapi_instrumentator import Instrumentator


def instrument_metrics(app: FastAPI, *, service_name: str) -> None:
    """Attach Prometheus instrumentation to a FastAPI app and expose ``/metrics``.

    HTTP request rate, latency histograms, and in-flight requests are auto-tracked.
    """
    Instrumentator(
        should_group_status_codes=True,
        should_ignore_untemplated=True,
        excluded_handlers=["/metrics", "/healthz"],
        env_var_name="ENABLE_METRICS",
    ).instrument(app, metric_namespace="jobs_platform", metric_subsystem=service_name).expose(
        app, endpoint="/metrics", include_in_schema=False
    )
