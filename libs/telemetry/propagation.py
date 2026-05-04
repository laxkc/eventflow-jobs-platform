"""W3C TraceContext propagation across the Kafka boundary.

We inject the active span's traceparent (and tracestate) into a small dict at
enqueue time. The outbox relay reads it back and emits it as a Kafka message
header. The consumer extracts it from the headers and continues the trace.
"""
from __future__ import annotations

from typing import Any

from opentelemetry import context as otel_context
from opentelemetry.propagate import extract, inject


def current_carrier() -> dict[str, str]:
    """Return a carrier dict with `traceparent` (and `tracestate`) for the active span."""
    carrier: dict[str, str] = {}
    inject(carrier)
    return carrier


def extract_context(carrier: dict[str, str] | None) -> otel_context.Context:
    """Build an OTel context from a carrier dict (or empty if None)."""
    if not carrier:
        return otel_context.Context()
    return extract(carrier)


def carrier_to_kafka_headers(carrier: dict[str, str] | None) -> list[tuple[str, bytes]]:
    if not carrier:
        return []
    return [(k, v.encode("utf-8")) for k, v in carrier.items()]


def kafka_headers_to_carrier(headers: Any) -> dict[str, str]:
    """confluent-kafka headers come as list[tuple[str, bytes]] | None."""
    if not headers:
        return {}
    out: dict[str, str] = {}
    for k, v in headers:
        if isinstance(v, (bytes, bytearray)):
            out[k] = v.decode("utf-8", errors="replace")
        else:
            out[k] = str(v)
    return out
