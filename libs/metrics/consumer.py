from prometheus_client import Counter

CONSUMER_EVENTS = Counter(
    "jobs_platform_consumer_events_total",
    "Events processed by a consumer",
    labelnames=("consumer", "topic", "event_type"),
)

CONSUMER_FAILURES = Counter(
    "jobs_platform_consumer_failures_total",
    "Events that raised an exception while being handled",
    labelnames=("consumer", "topic", "event_type"),
)
