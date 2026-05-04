from prometheus_client import Counter, Gauge

OUTBOX_PENDING = Gauge(
    "jobs_platform_outbox_pending",
    "Outbox rows still waiting to be published",
    labelnames=("service",),
)

OUTBOX_PUBLISHED = Counter(
    "jobs_platform_outbox_published_total",
    "Total outbox rows published to Kafka",
    labelnames=("service", "topic"),
)
