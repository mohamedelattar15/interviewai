from ipaddress import ip_address
from urllib.parse import urlsplit

from fastapi import HTTPException
from httpx import AsyncClient, RequestError, TimeoutException
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.schemas.candidate import MAX_JOB_DESCRIPTION_LENGTH, JobImportPreview


class DeepSeekPage(BaseModel):
    title: str
    content: str


def validate_import_host(url: str) -> None:
    host = (urlsplit(url).hostname or "").rstrip(".").lower()
    if host in {"linkedin.com", "lnkd.in"} or host.endswith((".linkedin.com", ".lnkd.in")):
        raise HTTPException(status_code=400, detail="JOB_IMPORT_LINKEDIN")
    try:
        address = ip_address(host)
    except ValueError:
        if "." not in host or host.endswith((".localhost", ".local", ".internal")):
            raise HTTPException(status_code=400, detail="JOB_IMPORT_PUBLIC_URL_REQUIRED") from None
    else:
        if not address.is_global:
            raise HTTPException(status_code=400, detail="JOB_IMPORT_PUBLIC_URL_REQUIRED")


async def fetch_offer_preview(url: str) -> JobImportPreview:
    validate_import_host(url)
    settings = get_settings()
    if not settings.deepseek_api_key:
        raise HTTPException(status_code=503, detail="JOB_IMPORT_NOT_CONFIGURED")
    base = settings.deepseek_base_url.rstrip("/")
    api_base = base if base.endswith("/v1") else f"{base}/v1"

    try:
        async with AsyncClient(timeout=settings.llm_timeout_seconds) as client:
            response = await client.post(
                f"{api_base}/tools/fetch",
                headers={"Authorization": f"Bearer {settings.deepseek_api_key}"},
                json={"url": url.partition("#")[0]},
            )
    except TimeoutException as error:
        raise HTTPException(status_code=504, detail="JOB_IMPORT_TIMEOUT") from error
    except RequestError as error:
        raise HTTPException(status_code=502, detail="JOB_IMPORT_UNAVAILABLE") from error

    if response.status_code == 402:
        raise HTTPException(status_code=402, detail="JOB_IMPORT_PAYMENT_REQUIRED")
    if response.status_code == 429:
        raise HTTPException(status_code=429, detail="RATE_LIMITED")
    if response.status_code != 200:
        raise HTTPException(status_code=502, detail="JOB_IMPORT_UNAVAILABLE")

    try:
        page = DeepSeekPage.model_validate_json(response.content)
    except ValidationError as error:
        raise HTTPException(status_code=502, detail="JOB_IMPORT_UNAVAILABLE") from error
    content = page.content.strip()
    if len(content) < 20:
        raise HTTPException(status_code=422, detail="JOB_IMPORT_EMPTY")

    return JobImportPreview(
        title=page.title.strip()[:180],
        description_text=content[:MAX_JOB_DESCRIPTION_LENGTH],
        truncated=len(content) > MAX_JOB_DESCRIPTION_LENGTH,
    )
