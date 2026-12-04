import asyncio
import json

import pytest
from fastapi import HTTPException
from httpx import AsyncClient, MockTransport, Response

from app.core.config import Settings
from app.services import offer_import


def test_fetch_preview_uses_configured_deepseek_transport(monkeypatch) -> None:
    settings = Settings(deepseek_api_key="test-key", deepseek_base_url="https://api.deepseek.com/v1")
    monkeypatch.setattr(offer_import, "get_settings", lambda: settings)

    def respond(request):
        assert str(request.url) == "https://api.deepseek.com/v1/tools/fetch"
        assert request.headers["Authorization"] == "Bearer test-key"
        assert json.loads(request.content) == {"url": "https://careers.example.org/job"}
        return Response(200, json={"title": " Poste Python ", "content": "D" * 20001})

    monkeypatch.setattr(
        offer_import, "AsyncClient", lambda **kwargs: AsyncClient(transport=MockTransport(respond), **kwargs)
    )
    preview = asyncio.run(offer_import.fetch_offer_preview("https://careers.example.org/job#details"))
    assert preview.title == "Poste Python"
    assert len(preview.description_text) == 20000
    assert preview.truncated


@pytest.mark.parametrize(
    ("url", "error_code"),
    [
        ("https://www.linkedin.com/jobs/view/123", "JOB_IMPORT_LINKEDIN"),
        ("https://lnkd.in/example", "JOB_IMPORT_LINKEDIN"),
        ("https://127.0.0.1/job", "JOB_IMPORT_PUBLIC_URL_REQUIRED"),
    ],
)
def test_unsupported_sources_do_not_reach_the_provider(monkeypatch, url, error_code) -> None:
    def unexpected_client(**_kwargs):
        pytest.fail("This source should be rejected before creating a provider client.")

    monkeypatch.setattr(offer_import, "AsyncClient", unexpected_client)
    with pytest.raises(HTTPException) as error:
        asyncio.run(offer_import.fetch_offer_preview(url))
    assert error.value.detail == error_code


def test_fetch_preserves_provider_billing_error(monkeypatch) -> None:
    settings = Settings(deepseek_api_key="test-key")
    monkeypatch.setattr(offer_import, "get_settings", lambda: settings)
    transport = MockTransport(lambda _request: Response(402))
    monkeypatch.setattr(
        offer_import, "AsyncClient", lambda **kwargs: AsyncClient(transport=transport, **kwargs)
    )

    with pytest.raises(HTTPException) as error:
        asyncio.run(offer_import.fetch_offer_preview("https://careers.example.org/job"))
    assert error.value.status_code == 402
    assert error.value.detail == "JOB_IMPORT_PAYMENT_REQUIRED"
