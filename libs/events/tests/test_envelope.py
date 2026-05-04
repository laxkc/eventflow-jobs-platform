from datetime import datetime, timezone
from uuid import uuid4

from libs.events import Envelope, JobApplicationSubmitted, UserRegistered


def test_envelope_round_trip_user_registered() -> None:
    payload = UserRegistered(
        user_id=uuid4(),
        email="alice@example.com",
        registered_at=datetime.now(timezone.utc),
    )
    env = Envelope.wrap(payload)
    raw = env.to_json_bytes()

    restored = Envelope.from_json_bytes(raw)
    assert restored.event_type == "user.registered"
    assert restored.payload.email == "alice@example.com"  # type: ignore[union-attr]


def test_envelope_round_trip_application_submitted() -> None:
    payload = JobApplicationSubmitted(
        application_id=uuid4(),
        user_id=uuid4(),
        job_id=uuid4(),
        submitted_at=datetime.now(timezone.utc),
    )
    env = Envelope.wrap(payload)
    restored = Envelope.from_json_bytes(env.to_json_bytes())
    assert restored.event_type == "job.application.submitted"
    assert restored.payload.application_id == payload.application_id  # type: ignore[union-attr]


def test_envelope_event_type_matches_payload() -> None:
    payload = UserRegistered(
        user_id=uuid4(),
        email="bob@example.com",
        registered_at=datetime.now(timezone.utc),
    )
    env = Envelope.wrap(payload)
    assert env.event_type == payload.event_type
