import asyncio
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.db.session import SessionFactory, engine
from app.main import app
from app.models import User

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
                },
                headers=headers,
            )
            assert created.status_code == 201
            job = created.json()
            assert job["title"] == "Développeur Python"
            assert job["company"] is None

            assert (
                client.post(
                    "/api/v1/job-descriptions",
                    json={"title": "Court", "description_text": "trop court"},
                    headers=headers,
                ).status_code
                == 422
            )
            assert client.get("/api/v1/job-descriptions").json()[0]["id"] == job["id"]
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
