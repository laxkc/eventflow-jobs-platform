from __future__ import annotations

import logging
from typing import Protocol

log = logging.getLogger("consumer.email.provider")


class EmailProvider(Protocol):
    def send(self, *, to: str, subject: str, body: str) -> None: ...


class ConsoleEmailProvider:
    def send(self, *, to: str, subject: str, body: str) -> None:
        log.info("--- email to %s ---\nSubject: %s\n\n%s\n", to, subject, body)
