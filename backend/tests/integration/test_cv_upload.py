import asyncio
import io
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.core.config import get_settings
from app.db.session import SessionFactory, engine
from app.main import app
from app.models import User

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"
MINIMAL_PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"


def register_and_login(client: TestClient, email: str) -> None:
    client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD},
        headers={"Origin": FRONTEND_ORIGIN},
    )
    client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": PASSWORD},
        headers={"Origin": FRONTEND_ORIGIN},
    )
    grant_consent(client, {"Origin": FRONTEND_ORIGIN})


def upload(client: TestClient, name: str, content: bytes, content_type: str = "application/pdf"):
    return client.post(
        "/api/v1/cv",
        files={"file": (name, io.BytesIO(content), content_type)},
        headers={"Origin": FRONTEND_ORIGIN},
    )


def grant_consent(client: TestClient, headers: dict) -> None:
    response = client.post(
        "/api/v1/consent", json={"purpose": "processing", "decision": "granted"}, headers=headers
    )
    assert response.status_code == 201


def test_cv_upload_validates_structure_and_is_private_to_its_owner() -> None:
    email_a = f"phase3-cv-a-{uuid4().hex}@example.com"
    email_b = f"phase3-cv-b-{uuid4().hex}@example.com"
    storage = get_settings().cv_storage_dir
    try:
        with TestClient(app) as client:
            assert upload(client, "cv.pdf", MINIMAL_PDF).status_code == 401
            register_and_login(client, email_a)

            created = upload(client, "cv.pdf", MINIMAL_PDF)
            assert created.status_code == 201
            document = created.json()
            assert document["status"] == "uploaded"
            assert document["mime_type"] == "application/pdf"
            stored = list(storage.glob("*.pdf"))
            assert len(stored) == 1
            assert stored[0].read_bytes() == MINIMAL_PDF

            assert upload(client, "cv.exe", b"MZ\x90\x00binary", "application/pdf").status_code == 422
            assert upload(client, "cv.pdf", b"MZ\x90\x00binary").status_code == 422
            assert upload(client, "cv.pdf", MINIMAL_PDF, "text/plain").status_code == 422
            assert upload(client, "cv.pdf", MINIMAL_PDF, "image/png").status_code == 422
            assert len(list(storage.glob("*.pdf"))) == 1

            traversal = upload(client, "../../etc/passwd.pdf", MINIMAL_PDF)
            assert traversal.status_code == 201
            assert traversal.json()["file_name"] == "passwd.pdf"
            assert (storage / traversal.json()["file_name"]).exists() is False

            assert client.get(f"/api/v1/cv/{document['id']}").status_code == 200

            register_and_login(client, email_b)
            assert client.get(f"/api/v1/cv/{document['id']}").status_code == 404
            assert (
                client.delete(f"/api/v1/cv/{document['id']}", headers={"Origin": FRONTEND_ORIGIN}).status_code
                == 404
            )

            register_and_login(client, email_a)
            assert (
                client.delete(f"/api/v1/cv/{document['id']}", headers={"Origin": FRONTEND_ORIGIN}).status_code
                == 204
            )
            assert client.get(f"/api/v1/cv/{document['id']}").status_code == 404
            assert not (storage / stored[0].name).exists()
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email.in_([email_a, email_b])))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
        for leftover in Path(storage).glob("*.pdf"):
            leftover.unlink(missing_ok=True)


def test_cv_upload_rejects_oversized_files() -> None:
    email = f"phase3-cv-big-{uuid4().hex}@example.com"
    limit = get_settings().cv_max_bytes
    try:
        with TestClient(app) as client:
            register_and_login(client, email)
            oversized = MINIMAL_PDF + b"0" * (limit + 1)
            assert upload(client, "cv.pdf", oversized).status_code == 422
            assert list(get_settings().cv_storage_dir.glob("*.pdf")) == []
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
