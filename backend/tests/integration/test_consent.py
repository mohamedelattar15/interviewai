import asyncio
import sys
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.db.session import SessionFactory, engine
from app.main import app
from app.models import User
from app.services.consent import notice_version

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"
HEADERS = {"Origin": FRONTEND_ORIGIN}


def test_interview_and_cv_are_blocked_without_processing_consent() -> None:
    email = f"phase6-consent-{uuid4().hex}@example.com"
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=HEADERS)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=HEADERS)

            status = client.get("/api/v1/consent")
            assert status.status_code == 200
            assert status.json()["notice_version"] == notice_version()
            assert "DRAFT, REQUIRES LEGAL REVIEW" in status.json()["notice_text"]
            assert status.json()["processing"] is None

            blocked = client.post("/api/v1/interviews", json={"language": "fr"}, headers=HEADERS)
            assert blocked.status_code == 403
            assert blocked.json()["error"]["code"] == "CONSENT_REQUIRED"
            assert (
                client.post(
                    "/api/v1/cv",
                    files={"file": ("cv.pdf", b"%PDF-1.4\n%%EOF\n", "application/pdf")},
                    headers=HEADERS,
                ).status_code
                == 403
            )

            granted = client.post(
                "/api/v1/consent",
                json={"purpose": "processing", "decision": "granted"},
                headers=HEADERS,
            )
            assert granted.status_code == 201
            assert granted.json()["processing"] == "granted"
            assert (
                client.post("/api/v1/interviews", json={"language": "fr"}, headers=HEADERS).status_code == 200
            )

    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_new_notice_version_requires_consent_again() -> None:
    from app.services import consent

    email = f"phase6-consent-v-{uuid4().hex}@example.com"
    original = consent.notice_version
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=HEADERS)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=HEADERS)
            client.post(
                "/api/v1/consent",
                json={"purpose": "processing", "decision": "granted"},
                headers=HEADERS,
            )
            assert (
                client.post("/api/v1/interviews", json={"language": "fr"}, headers=HEADERS).status_code == 200
            )

            consent.notice_version = lambda: "new-version"
            import app.services.interview_runtime as runtime

            runtime.require_processing_consent = consent.require_processing_consent
            blocked = client.post("/api/v1/interviews", json={"language": "fr"}, headers=HEADERS)
            assert blocked.status_code == 403
            assert blocked.json()["error"]["code"] == "CONSENT_REQUIRED"
    finally:
        consent.notice_version = original

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
