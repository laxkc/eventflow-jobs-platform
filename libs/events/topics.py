from enum import StrEnum


class Topic(StrEnum):
    USER_REGISTERED = "user.registered"
    JOB_APPLICATION_SUBMITTED = "job.application.submitted"
    JOB_APPLICATION_STATUS_CHANGED = "job.application.status_changed"
    NOTIFICATIONS_DLQ = "notifications.dlq"
