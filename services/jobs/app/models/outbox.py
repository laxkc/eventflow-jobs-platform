from libs.outbox import OutboxMixin
from services.jobs.app.db import Base


class Outbox(OutboxMixin, Base):
    pass
