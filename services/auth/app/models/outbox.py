from libs.outbox import OutboxMixin
from services.auth.app.db import Base


class Outbox(OutboxMixin, Base):
    pass
