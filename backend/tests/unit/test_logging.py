import json
import logging

from app.core.logging import JsonFormatter, redact


def test_redact_hides_sensitive_keys_and_secret_values() -> None:
    payload = {
        "password": "ExamplePass1234!Local",
        "api_key": "sk-abcdefghijkl",
        "transcript_confirmed": "mon entretien",
        "nested": {"authorization": "Bearer abc"},
        "message": "cl? sk-abcdefghijkl expos?e",
        "count": 3,
    }
    cleaned = redact(payload)
    assert cleaned["password"] == "[redacted]"
    assert cleaned["api_key"] == "[redacted]"
    assert cleaned["transcript_confirmed"] == "[redacted]"
    assert cleaned["nested"]["authorization"] == "[redacted]"
    assert "sk-abcdefghijkl" not in cleaned["message"]
    assert cleaned["count"] == 3


def test_redact_truncates_long_text() -> None:
    cleaned = redact({"note": "x" * 500})
    assert len(cleaned["note"]) == 201


def test_json_formatter_emits_structured_record() -> None:
    record = logging.LogRecord("interviewai.test", logging.INFO, __file__, 1, "hello", None, None)
    record.extra_fields = {"session_id": "abc", "cookie": "secret"}
    payload = json.loads(JsonFormatter().format(record))
    assert payload["message"] == "hello"
    assert payload["session_id"] == "abc"
    assert payload["cookie"] == "[redacted]"
    assert payload["request_id"]
