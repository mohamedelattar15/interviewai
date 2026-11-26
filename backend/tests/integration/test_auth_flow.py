import asyncio
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.db.session import SessionFactory, engine
from app.main import app
from app.models import User

FRONTEND_ORIGIN = "http://localhost:3000"


def test_registration_login_protected_identity_and_logout_revocation() -> None:
    email = f"phase1-{uuid4().hex}@example.com"
    password = "ExamplePass1234!Local"

    try:
        with TestClient(app) as client:
            anonymous = client.get("/api/v1/auth/me")
            assert anonymous.status_code == 401

            register = client.post(
                "/api/v1/auth/register",
                json={"email": email, "password": password},
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert register.status_code == 202

            duplicate_register = client.post(
                "/api/v1/auth/register",
                json={"email": email, "password": password},
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert duplicate_register.status_code == register.status_code
            assert duplicate_register.json() == register.json()

            wrong_password = client.post(
                "/api/v1/auth/login",
                data={"username": email, "password": "WrongPass1234!Local"},
                headers={"Origin": FRONTEND_ORIGIN},
            )
            unknown_account = client.post(
                "/api/v1/auth/login",
                data={"username": f"missing-{uuid4().hex}@example.com", "password": password},
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert wrong_password.status_code == unknown_account.status_code == 400
            wrong_error = wrong_password.json()["error"]
            unknown_error = unknown_account.json()["error"]
            assert wrong_error["code"] == unknown_error["code"]
            assert wrong_error["message"] == unknown_error["message"]

            login = client.post(
                "/api/v1/auth/login",
                data={"username": email, "password": password},
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert login.status_code == 204
            assert "interviewai_session" in client.cookies

            identity = client.get("/api/v1/auth/me")
            assert identity.status_code == 200
            assert identity.json()["email"] == email
            assert identity.json()["role"] == "candidate"

            logout = client.post("/api/v1/auth/logout", headers={"Origin": FRONTEND_ORIGIN})
            assert logout.status_code == 204
            assert client.get("/api/v1/auth/me").status_code == 401

    finally:

        async def remove_smoke_user() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(remove_smoke_user(), loop_factory=asyncio.SelectorEventLoop)
