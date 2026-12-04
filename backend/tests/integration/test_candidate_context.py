import asyncio
import sys
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.api import candidate
from app.db.session import SessionFactory, engine
from app.main import app
from app.models import User
from app.schemas.candidate import JobImportPreview

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"


def register_and_login(client: TestClient, email: str) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD},
        headers={"Origin": FRONTEND_ORIGIN},
    )
    login = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": PASSWORD},
        headers={"Origin": FRONTEND_ORIGIN},
    )
    assert login.status_code == 204


def test_profile_and_job_descriptions_are_owned_and_bounded() -> None:
    email_a = f"phase3-a-{uuid4().hex}@example.com"
    email_b = f"phase3-b-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    try:
        with TestClient(app) as client:
            assert client.get("/api/v1/profile").status_code == 401
            register_and_login(client, email_a)

            empty = client.get("/api/v1/profile")
            assert empty.status_code == 200
            assert empty.json()["skills"] == []

            saved = client.put(
                "/api/v1/profile",
                json={
                    "headline": "  Développeuse backend  ",
                    "skills": ["Python", " Python ", "PostgreSQL"],
                    "experience": [{"role": "Stagiaire", "organization": "Exemple", "summary": "API"}],
                },
                headers=headers,
            )
            assert saved.status_code == 200
            assert saved.json()["headline"] == "Développeuse backend"
            assert saved.json()["skills"] == ["Python", "PostgreSQL"]

            updated = client.put(
                "/api/v1/profile", json={"headline": None, "skills": ["FastAPI"]}, headers=headers
            )
            assert updated.status_code == 200
            assert updated.json()["skills"] == ["FastAPI"]
            assert updated.json()["experience"] == []

            assert (
                client.put("/api/v1/profile", json={"headline": "x" * 181}, headers=headers).status_code
                == 422
            )
            assert (
                client.put(
                    "/api/v1/profile",
                    json={"skills": [f"skill-{index}" for index in range(51)]},
                    headers=headers,
                ).status_code
                == 422
            )

            created = client.post(
                "/api/v1/job-descriptions",
                json={
                    "title": " Développeur Python ",
                    "company": " ",
                    "description_text": "Nous cherchons un développeur Python pour construire des API.",
                    "source_url": "https://www.linkedin.com/jobs/view/123",
                },
                headers=headers,
            )
            assert created.status_code == 201
            job = created.json()
            assert job["title"] == "Développeur Python"
            assert job["company"] is None
            assert job["source_url"] == "https://www.linkedin.com/jobs/view/123"

            assert (
                client.post(
                    "/api/v1/job-descriptions",
                    json={"title": "Court", "description_text": "trop court"},
                    headers=headers,
                ).status_code
                == 422
            )
            listed = client.get("/api/v1/job-descriptions").json()
            assert listed[0]["id"] == job["id"]
            assert listed[0]["is_active"] is True
            assert listed[0]["source_url"] == job["source_url"]
            assert client.get(f"/api/v1/job-descriptions/{job['id']}").status_code == 200

            register_and_login(client, email_b)
            assert client.get(f"/api/v1/job-descriptions/{job['id']}").status_code == 404
            assert client.get("/api/v1/job-descriptions").json() == []
            assert client.get("/api/v1/profile").json()["skills"] == []
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email.in_([email_a, email_b])))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_job_offer_can_be_updated_activated_and_deleted() -> None:
    email = f"phase3-job-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    try:
        with TestClient(app) as client:
            register_and_login(client, email)
            first = client.post(
                "/api/v1/job-descriptions",
                json={
                    "title": "Offre A",
                    "description_text": "Une description de poste assez longue.",
                    "source_url": "https://careers.example.org/a",
                },
                headers=headers,
            ).json()
            second = client.post(
                "/api/v1/job-descriptions",
                json={"title": "Offre B", "description_text": "Une autre description de poste longue."},
                headers=headers,
            ).json()
            assert first["is_active"] is True
            assert second["is_active"] is False

            activated = client.post(f"/api/v1/job-descriptions/{second['id']}/activate", headers=headers)
            assert activated.status_code == 200
            assert activated.json()["is_active"] is True
            jobs = {item["id"]: item for item in client.get("/api/v1/job-descriptions").json()}
            assert jobs[second["id"]]["is_active"] is True
            assert jobs[first["id"]]["is_active"] is False

            updated = client.put(
                f"/api/v1/job-descriptions/{first['id']}",
                json={"title": "Offre A modifi?e", "description_text": "Description mise ? jour du poste."},
                headers=headers,
            )
            assert updated.status_code == 200
            assert updated.json()["title"] == "Offre A modifi?e"
            assert updated.json()["source_url"] == first["source_url"]

            assert (
                client.delete(f"/api/v1/job-descriptions/{second['id']}", headers=headers).status_code == 204
            )
            remaining = client.get("/api/v1/job-descriptions").json()
            assert [item["id"] for item in remaining] == [first["id"]]
            assert remaining[0]["is_active"] is True
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_offer_import_returns_a_preview_without_saving(monkeypatch) -> None:
    email = f"job-import-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}

    async def fake_fetch(url: str) -> JobImportPreview:
        assert url == "https://careers.example.org/poste"
        return JobImportPreview(title="Offre de test", description_text="Description fictive assez longue.")

    monkeypatch.setattr(candidate, "fetch_offer_preview", fake_fetch)

    try:
        with TestClient(app) as client:
            path = "/api/v1/job-descriptions/import"
            payload = {"url": "https://careers.example.org/poste"}
            assert client.post(path, json=payload, headers=headers).status_code == 401
            register_and_login(client, email)
            preview = client.post(path, json=payload, headers=headers)
            assert preview.status_code == 200
            assert preview.json()["title"] == "Offre de test"
            assert client.get("/api/v1/job-descriptions").json() == []
            assert client.post(path, json={"url": "javascript:alert(1)"}, headers=headers).status_code == 422
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
