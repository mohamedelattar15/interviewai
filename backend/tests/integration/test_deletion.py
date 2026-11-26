import asyncio
import io
import sys
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete, select, text

from app.core.config import get_settings
from app.db.session import SessionFactory, engine
from app.main import app
from app.models import InterviewSession, User
from app.services.llm import TokenUsage
from app.workflows import interview_graph

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"
MINIMAL_PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"


async def fake_complete_json(system_prompt, user_prompt, schema, max_tokens, context=None):
    if schema.__name__ == "Plan":
        return (
            schema(
                questions=[
                    {"id": f"q{i}", "topic": f"t{i}", "prompt": f"Question {i}?", "type": "technical"}
                    for i in range(1, 3)
                ]
            ),
            TokenUsage(),
        )
    return schema(action="next_question"), TokenUsage()


async def count_rows(checks: list[tuple[str, str, str]]) -> list[int]:
    async with SessionFactory() as session:
        counts = [
            await session.scalar(
                text(f"SELECT count(*) FROM {table} WHERE {where} = :value"), {"value": value}
            )
            for table, where, value in checks
        ]
    await engine.dispose()
    return counts


def grant_consent(client: TestClient, headers: dict) -> None:
    response = client.post(
        "/api/v1/consent", json={"purpose": "processing", "decision": "granted"}, headers=headers
    )
    assert response.status_code == 201


def test_interview_deletion_removes_rows_and_checkpoints(monkeypatch) -> None:
    email = f"phase6-del-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    monkeypatch.setattr(interview_graph, "complete_json", fake_complete_json)
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            interview = client.post("/api/v1/interviews", json={"language": "fr"}, headers=headers).json()
            turn = client.post(f"/api/v1/interviews/{interview['id']}/start", headers=headers).json()["turn"]
            client.post(
                f"/api/v1/interviews/{interview['id']}/answers",
                json={
                    "event_id": str(uuid4()),
                    "question_id": turn["question_id"],
                    "transcript_raw": "a",
                    "transcript_confirmed": "answer",
                    "input_method": "typed",
                },
                headers=headers,
            )

        async def thread_id() -> str:
            async with SessionFactory() as session:
                value = str(await session.scalar(select(InterviewSession.thread_id)))
            await engine.dispose()
            return value

        asyncio.run(thread_id(), loop_factory=asyncio.SelectorEventLoop)

        with TestClient(app) as client:
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            assert client.delete(f"/api/v1/interviews/{interview['id']}").status_code == 403
            assert client.delete(f"/api/v1/interviews/{interview['id']}", headers=headers).status_code == 204
            assert client.get(f"/api/v1/interviews/{interview['id']}").status_code == 404
            assert client.delete(f"/api/v1/interviews/{interview['id']}", headers=headers).status_code == 204
        answer_rows = asyncio.run(
            count_rows([("answer_events", "session_id", interview["id"])]),
            loop_factory=asyncio.SelectorEventLoop,
        )
        assert answer_rows == [0]
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_account_deletion_removes_every_location(monkeypatch) -> None:
    email = f"phase6-account-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    storage = Path(get_settings().cv_storage_dir)
    monkeypatch.setattr(interview_graph, "complete_json", fake_complete_json)
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            client.post("/api/v1/interviews", json={"language": "fr"}, headers=headers)
            uploaded = client.post(
                "/api/v1/cv",
                files={"file": ("cv.pdf", io.BytesIO(MINIMAL_PDF), "application/pdf")},
                headers=headers,
            )
            assert uploaded.status_code == 201

        async def user_id() -> str:
            async with SessionFactory() as session:
                value = str(await session.scalar(select(User.id).where(User.email == email)))
            await engine.dispose()
            return value

        uid = asyncio.run(user_id(), loop_factory=asyncio.SelectorEventLoop)
        files_before = list(storage.glob("*.pdf"))
        assert files_before

        with TestClient(app) as client:
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            assert client.delete("/api/v1/account", headers=headers).status_code == 204
            assert client.get("/api/v1/auth/me").status_code == 401

        counts = asyncio.run(
            count_rows(
                [
                    ("users", "id", uid),
                    ("interview_sessions", "user_id", uid),
                    ("cv_documents", "user_id", uid),
                    ("candidate_profiles", "user_id", uid),
                    ("job_descriptions", "user_id", uid),
                ]
            ),
            loop_factory=asyncio.SelectorEventLoop,
        )
        assert counts == [0, 0, 0, 0, 0]
        assert not [path for path in files_before if path.exists()]
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
        for leftover in storage.glob("*.pdf"):
            leftover.unlink(missing_ok=True)
