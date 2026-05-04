from datetime import datetime, timezone
from uuid import uuid4

from libs.events import Topic, UserRegistered
from libs.outbox import OutboxMixin
from libs.outbox.enqueue import enqueue


class _FakeSession:
    def __init__(self) -> None:
        self.added: list[object] = []

    def add(self, obj: object) -> None:
        self.added.append(obj)


class _FakeOutbox(OutboxMixin):
    """Mimics a SQLAlchemy model — accepts kwargs in __init__ and stores them."""

    def __init__(self, **kwargs: object) -> None:
        for k, v in kwargs.items():
            setattr(self, k, v)


def test_enqueue_inserts_envelope_row() -> None:
    session = _FakeSession()
    payload = UserRegistered(
        user_id=uuid4(),
        email="z@b.com",
        registered_at=datetime.now(timezone.utc),
    )
    enqueue(session, _FakeOutbox, Topic.USER_REGISTERED, payload, key=payload.user_id)

    assert len(session.added) == 1
    row = session.added[0]
    assert row.topic == Topic.USER_REGISTERED.value
    assert row.event_type == "user.registered"
    assert row.key == str(payload.user_id)
    assert row.payload["payload"]["email"] == "z@b.com"
    assert row.payload["event_type"] == "user.registered"
    assert "event_id" in row.payload
    assert "trace_id" in row.payload
