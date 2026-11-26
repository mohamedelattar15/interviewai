"""Structured logging with redaction of secrets and long content.

Log lines are JSON objects with a request id. Keys that may hold secrets and
values longer than MAX_VALUE_CHARS are replaced before formatting, so a stray
transcript or key cannot leak through a log record.
"""

import json
import logging
import re
from contextvars import ContextVar
from uuid import uuid4

request_id: ContextVar[str] = ContextVar("request_id", default="-")

SENSITIVE_KEYS = re.compile(
    r"(password|secret|token|api[_-]?key|authorization|cookie|transcript|prompt|response|cv)", re.I
)
BEARER = re.compile(r"sk-[A-Za-z0-9]{8,}")
MAX_VALUE_CHARS = 200


def redact(value):
    if isinstance(value, dict):
        return {
            key: "[redacted]" if SENSITIVE_KEYS.search(str(key)) else redact(item)
            for key, item in value.items()
        }
    if isinstance(value, (list, tuple)):
        return [redact(item) for item in value]
    if isinstance(value, str):
        value = BEARER.sub("[redacted]", value)
        return value if len(value) <= MAX_VALUE_CHARS else value[:MAX_VALUE_CHARS] + "…"
    return value


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "level": record.levelname,
            "logger": record.name,
            "request_id": request_id.get(),
            "message": redact(record.getMessage()),
        }
        for key, value in getattr(record, "extra_fields", {}).items():
            payload[key] = "[redacted]" if SENSITIVE_KEYS.search(str(key)) else redact(value)
        return json.dumps(payload, ensure_ascii=False)


def configure_logging() -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(logging.INFO)


def new_request_id() -> str:
    return uuid4().hex
