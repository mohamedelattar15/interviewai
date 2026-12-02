import asyncio

import pytest
from fastapi import Request, Response

from app.core.config import get_settings
from app.core.request_origin import check_write_request_origin


@pytest.mark.parametrize(
    ("method", "origin", "expected"),
    [
        ("POST", "frontend", 204),
        ("POST", "foreign", 403),
        ("POST", None, 403),
        ("GET", None, 204),
    ],
)
def test_personal_mode_only_accepts_writes_from_frontend(monkeypatch, method, origin, expected):
    settings = get_settings()
    monkeypatch.setattr(settings, "local_no_auth", True)
    origins = {"frontend": settings.frontend_url, "foreign": "https://example.invalid"}
    headers = [(b"origin", origins[origin].encode())] if origin else []
    request = Request({"type": "http", "method": method, "path": "/api/v1/interviews", "headers": headers})

    async def next_handler(_request: Request) -> Response:
        return Response(status_code=204)

    response = asyncio.run(check_write_request_origin(request, next_handler))
    assert response.status_code == expected
