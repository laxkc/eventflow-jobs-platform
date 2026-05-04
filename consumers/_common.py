import logging
import os

from libs.metrics.standalone import start_metrics_server
from libs.telemetry import setup_tracing


def setup_logging(name: str) -> logging.Logger:
    level = os.environ.get("LOG_LEVEL", "INFO").upper()
    logging.basicConfig(
        level=level,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    return logging.getLogger(name)


def init_telemetry(service_name: str, *, metrics_port: int | None = None) -> None:
    """Initialize tracing and (optionally) the standalone Prometheus server.

    The metrics port can also come from the ``METRICS_PORT`` env var.
    """
    setup_tracing(service_name)
    start_metrics_server(metrics_port)


def kafka_servers() -> str:
    return os.environ.get("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
