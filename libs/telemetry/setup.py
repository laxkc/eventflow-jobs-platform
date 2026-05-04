from __future__ import annotations

import logging
import os

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import (
    BatchSpanProcessor,
    ConsoleSpanExporter,
    SimpleSpanProcessor,
)
from opentelemetry.semconv.resource import ResourceAttributes

log = logging.getLogger("telemetry")

_PROVIDER_SET = False


def setup_tracing(service_name: str) -> trace.Tracer:
    """Initialize the global tracer provider for this process.

    Reads ``OTEL_EXPORTER_OTLP_ENDPOINT`` (default ``http://localhost:4318``).
    Set ``OTEL_DISABLED=1`` to skip OTLP and write spans to the console.
    Calling this more than once is safe — the first call wins.
    """
    global _PROVIDER_SET
    if _PROVIDER_SET:
        return trace.get_tracer(service_name)

    resource = Resource.create(
        {
            ResourceAttributes.SERVICE_NAME: service_name,
            ResourceAttributes.SERVICE_NAMESPACE: "jobs-platform",
        }
    )
    provider = TracerProvider(resource=resource)

    if os.environ.get("OTEL_DISABLED"):
        provider.add_span_processor(SimpleSpanProcessor(ConsoleSpanExporter()))
    else:
        endpoint = os.environ.get(
            "OTEL_EXPORTER_OTLP_ENDPOINT", "http://localhost:4318"
        ).rstrip("/")
        exporter = OTLPSpanExporter(endpoint=f"{endpoint}/v1/traces")
        provider.add_span_processor(BatchSpanProcessor(exporter))

    trace.set_tracer_provider(provider)
    _PROVIDER_SET = True
    log.info("OpenTelemetry tracing initialized for service=%s", service_name)
    return trace.get_tracer(service_name)


def get_tracer(name: str) -> trace.Tracer:
    return trace.get_tracer(name)
