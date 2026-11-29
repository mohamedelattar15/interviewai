import asyncio
import sys
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.db.session import SessionFactory, engine
from app.main import app
from app.models import User

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"
HEADERS = {"Origin": FRONTEND_ORIGIN}


def test_every_user_owned_route_requires_authentication() -> None:
    owned = [
        ("GET", "/api/v1/profile"),
        ("PUT", "/api/v1/profile"),
        ("GET", "/api/v1/job-descriptions"),
        ("POST", "/api/v1/job-descriptions"),
        ("GET", f"/api/v1/job-descriptions/{uuid4()}"),
        ("POST", "/api/v1/cv"),
        ("GET", f"/api/v1/cv/{uuid4()}"),
        ("DELETE", f"/api/v1/cv/{uuid4()}"),
        ("GET", "/api/v1/interviews"),
        ("POST", "/api/v1/interviews"),
        ("GET", f"/api/v1/interviews/{uuid4()}"),
        ("POST", f"/api/v1/interviews/{uuid4()}/start"),
        ("POST", f"/api/v1/interviews/{uuid4()}/answers"),
        ("POST", f"/api/v1/interviews/{uuid4()}/end"),
        ("GET", f"/api/v1/interviews/{uuid4()}/report"),
        ("GET", f"/api/v1/interviews/{uuid4()}/evaluations"),
        ("DELETE", f"/api/v1/interviews/{uuid4()}"),
        ("GET", "/api/v1/usage"),
        ("GET", "/api/v1/consent"),
        ("POST", "/api/v1/consent"),
        ("DELETE", "/api/v1/account"),
    ]
    with TestClient(app) as client:
        for method, path in owned:
            response = client.request(method, path, headers=HEADERS)
            assert response.status_code in {401, 403}, f"{method} {path} -> {response.status_code}"


def test_cross_user_access_is_refused_and_secrets_never_leak() -> None:
    email_a = f"phase6-sec-a-{uuid4().hex}@example.com"
    email_b = f"phase6-sec-b-{uuid4().hex}@example.com"
    try:
        with TestClient(app) as client:
            for email in (email_a, email_b):
                client.post(
                    "/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=HEADERS
                )
            client.post(
                "/api/v1/auth/login", data={"username": email_a, "password": PASSWORD}, headers=HEADERS
            )
            client.post(
                "/api/v1/consent",
                json={"purpose": "processing", "decision": "granted"},
                headers=HEADERS,
            )
            job = client.post(
                "/api/v1/job-descriptions",
                json={"title": "Dev", "description_text": "Une description de poste suffisamment longue."},
                headers=HEADERS,
            ).json()
            interview = client.post("/api/v1/interviews", json={"language": "fr"}, headers=HEADERS).json()

            client.post(
                "/api/v1/auth/login", data={"username": email_b, "password": PASSWORD}, headers=HEADERS
            )
            for path in (
                f"/api/v1/job-descriptions/{job['id']}",
                f"/api/v1/interviews/{interview['id']}",
                f"/api/v1/interviews/{interview['id']}/report",
                f"/api/v1/interviews/{interview['id']}/evaluations",
            ):
                assert client.get(path).status_code == 404, path
            assert client.get("/api/v1/job-descriptions").json() == []
            assert client.get("/api/v1/interviews").json() == []
            assert client.get("/api/v1/usage").json()["calls"] == 0

            login = client.post(
                "/api/v1/auth/login", data={"username": email_a, "password": PASSWORD}, headers=HEADERS
            )
            assert login.headers.get("X-Request-ID")
            identity = client.get("/api/v1/auth/me")
            body = identity.text.lower()
            assert "hashed_password" not in body
            assert "deepseek" not in body
            assert "sk-" not in body
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email.in_([email_a, email_b])))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_cors_preflight_allows_profile_and_deletion_methods() -> None:
    with TestClient(app) as client:
        for method, path in (("PUT", "/api/v1/profile"), ("DELETE", "/api/v1/account")):
            response = client.options(
                path,
                headers={
                    "Origin": FRONTEND_ORIGIN,
                    "Access-Control-Request-Method": method,
                    "Access-Control-Request-Headers": "content-type",
                },
            )
            assert response.status_code == 200, method
            assert method in response.headers["access-control-allow-methods"]


def test_rate_limiter_blocks_repeated_requests(monkeypatch) -> None:
    from app.core import rate_limit
    from app.core.config import get_settings

    rate_limit.reset()
    settings = get_settings()
    monkeypatch.setattr(settings, "auth_rate_limit_per_minute", 2)
    # The counter is process-wide: reset it before other tests log in again.
    try:
        with TestClient(app) as client:
            statuses = [
                client.post(
                    "/api/v1/auth/login",
                    data={"username": "unknown@example.com", "password": "WrongPass1234!Local"},
                    headers=HEADERS,
                ).status_code
                for _ in range(3)
            ]
        assert statuses[:2] == [400, 400]
        assert statuses[2] == 429
    finally:
        rate_limit.reset()


def test_session_creation_is_rate_limited_per_user(monkeypatch) -> None:
    from app.core import rate_limit
    from app.core.config import get_settings

    email = f"phase6-rate-{uuid4().hex}@example.com"
    rate_limit.reset()
    settings = get_settings()
    monkeypatch.setattr(settings, "session_rate_limit_per_minute", 1)
    monkeypatch.setattr(settings, "max_sessions_per_day", 50)
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=HEADERS)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=HEADERS)
            client.post(
                "/api/v1/consent",
                json={"purpose": "processing", "decision": "granted"},
                headers=HEADERS,
            )
            first = client.post("/api/v1/interviews", json={"language": "fr"}, headers=HEADERS)
            second = client.post("/api/v1/interviews", json={"language": "fr"}, headers=HEADERS)
            assert first.status_code == 200
            assert second.status_code == 429
            assert second.json()["error"]["code"] == "RATE_LIMITED"
    finally:
        rate_limit.reset()

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
