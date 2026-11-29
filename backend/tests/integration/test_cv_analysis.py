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
from app.schemas.candidate import CvExtractionResult
from app.services import cv_profile

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"


def build_pdf(text: str) -> bytes:
    content = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET".encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length " + str(len(content)).encode() + b" >>\nstream\n" + content + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    for offset in offsets:
        out += f"{offset:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(out)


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


def upload(client: TestClient, content: bytes):
    return client.post(
        "/api/v1/cv",
        files={"file": ("cv.pdf", io.BytesIO(content), "application/pdf")},
        headers={"Origin": FRONTEND_ORIGIN},
    )


def grant_consent(client: TestClient, headers: dict) -> None:
    response = client.post(
        "/api/v1/consent", json={"purpose": "processing", "decision": "granted"}, headers=headers
    )
    assert response.status_code == 201


def test_cv_analysis_extracts_fields_and_confirms_profile(monkeypatch) -> None:
    email = f"phase3-ai-{uuid4().hex}@example.com"
    captured: dict[str, str] = {}

    async def fake_extract(language: str, text: str, user_id=None) -> CvExtractionResult:
        captured["text"] = text
        return CvExtractionResult(
            headline="Développeuse Python",
            skills=["Python", "PostgreSQL"],
            experience=[
                {
                    "role": "Développeuse",
                    "organization": "Exemple",
                    "years": "2022-2024",
                    "highlights": ["API"],
                }
            ],
            education=[{"degree": "Master", "institution": "Université", "years": "2021"}],
        )

    monkeypatch.setattr(cv_profile, "extract_profile", fake_extract)
    monkeypatch.setattr("app.services.candidate.extract_profile", fake_extract)
    try:
        with TestClient(app) as client:
            register_and_login(client, email)
            created = upload(client, build_pdf("Amina amina@example.com Developpeuse Python PostgreSQL"))
            assert created.status_code == 201
            cv_id = created.json()["id"]

            analyzed = client.post(f"/api/v1/cv/{cv_id}/analyze", headers={"Origin": FRONTEND_ORIGIN})
            assert analyzed.status_code == 200
            body = analyzed.json()
            assert body["review_status"] == "unverified"
            assert body["extracted"]["skills"] == ["Python", "PostgreSQL"]
            assert "example.com" not in captured["text"]

            assert client.get(f"/api/v1/cv/{cv_id}").json()["status"] == "extracted"

            confirmed = client.post(f"/api/v1/cv/{cv_id}/confirm", headers={"Origin": FRONTEND_ORIGIN})
            assert confirmed.status_code == 200
            profile = confirmed.json()
            assert profile["headline"] == "Développeuse Python"
            assert profile["education"][0]["degree"] == "Master"
            assert profile["experience"][0]["summary"] == "API"

            again = client.post(f"/api/v1/cv/{cv_id}/analyze", headers={"Origin": FRONTEND_ORIGIN})
            assert again.json()["id"] == body["id"]
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
        for leftover in Path(get_settings().cv_storage_dir).glob("*.pdf"):
            leftover.unlink(missing_ok=True)


def test_scanned_cv_requires_manual_entry(monkeypatch) -> None:
    email = f"phase3-scan-{uuid4().hex}@example.com"
    called = False

    async def fail_if_called(language: str, text: str, user_id=None) -> CvExtractionResult:
        nonlocal called
        called = True
        raise AssertionError("The LLM must not be called without text")

    monkeypatch.setattr("app.services.candidate.extract_profile", fail_if_called)
    try:
        with TestClient(app) as client:
            register_and_login(client, email)
            created = upload(client, build_pdf(""))
            cv_id = created.json()["id"]
            response = client.post(f"/api/v1/cv/{cv_id}/analyze", headers={"Origin": FRONTEND_ORIGIN})
            assert response.status_code == 422
            assert response.json()["error"]["code"] == "CV_TEXT_UNAVAILABLE"
            assert called is False
            assert client.get(f"/api/v1/cv/{cv_id}").json()["status"] == "needs_manual_entry"
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
        for leftover in Path(get_settings().cv_storage_dir).glob("*.pdf"):
            leftover.unlink(missing_ok=True)


def test_extraction_deduplicates_and_flags_gaps(monkeypatch) -> None:
    from app.schemas.candidate import CvExtractionResult
    from app.services.cv_profile import missing_details, normalise_extraction

    raw = CvExtractionResult(
        headline="",
        skills=["Python", "python", " SQL "],
        experience=[
            {"role": "Stage", "organization": "ACME", "years": "2024"},
            {"role": "stage", "organization": "acme", "years": "2024"},
            {"role": "Alternance", "organization": "Beta", "years": "depuis"},
        ],
        education=[{"degree": "Master", "years": ""}],
        projects=[],
    )
    cleaned = normalise_extraction(raw)
    assert cleaned.skills == ["Python", "SQL"]
    assert len(cleaned.experience) == 2
    assert cleaned.experience[1].years == ""
    gaps = missing_details(cleaned)
    assert "Titre professionnel absent" in gaps
    assert any("dates" in gap for gap in gaps)
