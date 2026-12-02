import asyncio
import sys
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.config import get_settings
from app.db.session import SessionFactory, engine
from app.main import app
from app.models import AnswerEvent, User
from app.services.llm import LLMError, TokenUsage
from app.workflows import interview_graph

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


def grant_consent(client: TestClient, headers: dict) -> None:
    response = client.post(
        "/api/v1/consent", json={"purpose": "processing", "decision": "granted"}, headers=headers
    )
    assert response.status_code == 201


def test_authenticated_interview_is_owned_and_answer_retry_is_idempotent(monkeypatch) -> None:
    email_a = f"phase2-a-{uuid4().hex}@example.com"
    email_b = f"phase2-b-{uuid4().hex}@example.com"
    password = "ExamplePass1234!Local"
    event_id = uuid4()

    async def fake_complete_json(system_prompt, user_prompt, schema, max_tokens, context=None):
        if schema.__name__ == "EvaluationOutput":
            return (
                schema(
                    status="ok",
                    dimensions=[
                        {
                            "name": "technical_correctness",
                            "level": "solid",
                            "evidence": ["Mentionne la validation des entr?es."],
                        }
                    ],
                ),
                TokenUsage(),
            )
        if schema.__name__ == "ReportOutput":
            return (
                schema(
                    summary="Entretien correct dans l'ensemble.",
                    strengths=["Structure claire."],
                    improvement_areas=["Ajouter des exemples concrets."],
                    practice_suggestions=["S'entra?ner sur les tests d'API."],
                ),
                TokenUsage(),
            )
        if schema.__name__ == "Plan":
            return (
                schema(
                    questions=[
                        {
                            "id": f"q{index}",
                            "topic": f"topic {index}",
                            "prompt": f"Question {index}?",
                            "type": "technical",
                            "expected_concepts": [],
                        }
                        for index in range(1, 4)
                    ]
                ),
                TokenUsage(input_tokens=12, output_tokens=4),
            )
        return schema(action="next_question"), TokenUsage(input_tokens=12, output_tokens=4)

    monkeypatch.setattr(interview_graph, "complete_json", fake_complete_json)
    try:
        with TestClient(app) as client:
            for email in (email_a, email_b):
                response = client.post(
                    "/api/v1/auth/register",
                    json={"email": email, "password": password},
                    headers={"Origin": FRONTEND_ORIGIN},
                )
                assert response.status_code == 202

            assert (
                client.post(
                    "/api/v1/auth/login",
                    data={"username": email_a, "password": password},
                    headers={"Origin": FRONTEND_ORIGIN},
                ).status_code
                == 204
            )
            grant_consent(client, {"Origin": FRONTEND_ORIGIN})
            created = client.post(
                "/api/v1/interviews",
                json={"language": "en", "max_questions": 3},
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert created.status_code == 200
            interview_id = created.json()["id"]
            current = client.post(
                f"/api/v1/interviews/{interview_id}/start", headers={"Origin": FRONTEND_ORIGIN}
            )
            assert current.status_code == 200
            first_turn = current.json()["turn"]
            blank_answer = client.post(
                f"/api/v1/interviews/{interview_id}/answers",
                json={
                    "event_id": str(uuid4()),
                    "question_id": first_turn["question_id"],
                    "transcript_raw": "",
                    "transcript_confirmed": " \n\t ",
                    "input_method": "typed",
                },
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert blank_answer.status_code == 422

            assert (
                client.post(
                    "/api/v1/auth/login",
                    data={"username": email_b, "password": password},
                    headers={"Origin": FRONTEND_ORIGIN},
                ).status_code
                == 204
            )
            foreign_start = client.post(
                f"/api/v1/interviews/{interview_id}/start", headers={"Origin": FRONTEND_ORIGIN}
            )
            assert foreign_start.status_code == 404
            assert client.get(f"/api/v1/interviews/{interview_id}").status_code == 404
            assert client.get("/api/v1/interviews").json() == []

            assert (
                client.post(
                    "/api/v1/auth/login",
                    data={"username": email_a, "password": password},
                    headers={"Origin": FRONTEND_ORIGIN},
                ).status_code
                == 204
            )
            first_answer = {
                "event_id": str(event_id),
                "question_id": first_turn["question_id"],
                "transcript_raw": "raw speech",
                "transcript_confirmed": "confirmed answer",
                "input_method": "speech",
                "started_at": "2026-11-24T12:00:00Z",
                "completed_at": "2026-11-24T12:00:30Z",
            }
            first_result = client.post(
                f"/api/v1/interviews/{interview_id}/answers",
                json=first_answer,
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert first_result.status_code == 200
            retry_result = client.post(
                f"/api/v1/interviews/{interview_id}/answers",
                json=first_answer,
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert retry_result.status_code == 200
            assert retry_result.json() == first_result.json()
            assert first_result.json()["accepted"] is True

            for question_number in (2, 3):
                turn = first_result.json()["turn"]
                result = client.post(
                    f"/api/v1/interviews/{interview_id}/answers",
                    json={
                        **first_answer,
                        "event_id": str(uuid4()),
                        "question_id": turn["question_id"],
                        "transcript_confirmed": f"answer {question_number}",
                    },
                    headers={"Origin": FRONTEND_ORIGIN},
                )
                assert result.status_code == 200
                first_result = result
            assert first_result.json()["status"] == "complete"
            assert first_result.json()["turn"]["kind"] == "closing"

            listed = client.get("/api/v1/interviews")
            assert listed.status_code == 200
            assert [item["id"] for item in listed.json()] == [interview_id]
            detail = client.get(f"/api/v1/interviews/{interview_id}")
            assert detail.status_code == 200
            assert detail.json()["status"] == "complete"
            assert [turn["kind"] for turn in detail.json()["turns"]] == [
                "opening",
                "question",
                "question",
                "closing",
            ]
            assert [answer["transcript_confirmed"] for answer in detail.json()["answers"]] == [
                "confirmed answer",
                "answer 2",
                "answer 3",
            ]

            ended = client.post(f"/api/v1/interviews/{interview_id}/end", headers={"Origin": FRONTEND_ORIGIN})
            assert ended.status_code == 200
            assert ended.json()["turn"]["kind"] == "closing"
            assert ended.json()["status"] == "complete"
            again = client.post(f"/api/v1/interviews/{interview_id}/end", headers={"Origin": FRONTEND_ORIGIN})
            assert again.json() == ended.json()
            late_answer = client.post(
                f"/api/v1/interviews/{interview_id}/answers",
                json={**first_answer, "event_id": str(uuid4())},
                headers={"Origin": FRONTEND_ORIGIN},
            )
            assert late_answer.status_code == 409
    finally:

        async def read_and_cleanup():
            async with SessionFactory() as session:
                event = await session.scalar(select(AnswerEvent).where(AnswerEvent.event_key == event_id))
                stored = (event.transcript_raw, event.transcript_confirmed) if event else None
                await session.execute(delete(User).where(User.email.in_([email_a, email_b])))
                await session.commit()
            await engine.dispose()
            return stored

        persisted_answer = asyncio.run(read_and_cleanup(), loop_factory=asyncio.SelectorEventLoop)
    assert persisted_answer == ("raw speech", "confirmed answer")


def test_interview_survives_app_restart_and_llm_failure_is_retryable(monkeypatch) -> None:
    email = f"phase4-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    calls = {"decide": 0}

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
        calls["decide"] += 1
        if calls["decide"] == 2:
            raise LLMError("provider down")
        return schema(action="next_question"), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake_complete_json)
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            grant_consent(client, headers)
            interview_id = client.post(
                "/api/v1/interviews", json={"language": "fr", "max_questions": 2}, headers=headers
            ).json()["id"]
            first = client.post(f"/api/v1/interviews/{interview_id}/start", headers=headers)
            assert first.status_code == 200
            question_id = first.json()["turn"]["question_id"]
            event_id = uuid4()
            answer = {
                "event_id": str(event_id),
                "question_id": question_id,
                "transcript_raw": "answer",
                "transcript_confirmed": "detailed answer",
                "input_method": "typed",
            }
            assert (
                client.post(
                    f"/api/v1/interviews/{interview_id}/answers", json=answer, headers=headers
                ).status_code
                == 200
            )

        with TestClient(app) as restarted:
            restarted.post(
                "/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers
            )
            state = restarted.post(f"/api/v1/interviews/{interview_id}/start", headers=headers)
            assert state.status_code == 200
            assert state.json()["progress"]["question_index"] == 2
            next_question = state.json()["turn"]["question_id"]
            failing = {
                "event_id": str(uuid4()),
                "question_id": next_question,
                "transcript_raw": "answer",
                "transcript_confirmed": "detailed answer",
                "input_method": "typed",
            }
            failed = restarted.post(
                f"/api/v1/interviews/{interview_id}/answers", json=failing, headers=headers
            )
            assert failed.status_code == 503
            assert failed.json()["error"]["code"] == "LLM_UNAVAILABLE"
            retried = restarted.post(
                f"/api/v1/interviews/{interview_id}/answers", json=failing, headers=headers
            )
            assert retried.status_code == 200
            assert retried.json()["status"] == "complete"
            detail = restarted.get(f"/api/v1/interviews/{interview_id}").json()
            assert detail["status"] == "complete"
            assert len(detail["turns"]) == 3

            evaluations = restarted.get(f"/api/v1/interviews/{interview_id}/evaluations", headers=headers)
            assert evaluations.status_code == 200
            statuses = [item["status"] for item in evaluations.json()]
            assert len(statuses) == 2
            assert all(item["status"] in {"ok", "unavailable", "failed"} for item in evaluations.json())

            report = restarted.get(f"/api/v1/interviews/{interview_id}/report", headers=headers)
            assert report.status_code == 200
            body = report.json()
            assert body["summary"]
            assert body["missing_evaluations"] == 1
            assert any("AI-generated" in item for item in body["limitations"])
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_daily_session_and_answer_limits_are_enforced(monkeypatch) -> None:
    email = f"phase6-limit-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    settings = get_settings()

    async def fake_complete_json(system_prompt, user_prompt, schema, max_tokens, context=None):
        if schema.__name__ == "Plan":
            return (
                schema(
                    questions=[
                        {"id": f"q{i}", "topic": f"t{i}", "prompt": f"Question {i}?", "type": "technical"}
                        for i in range(1, 4)
                    ]
                ),
                TokenUsage(),
            )
        if schema.__name__ in {"EvaluationOutput", "ReportOutput"}:
            return schema(status="unavailable", summary="Rapport neutre."), TokenUsage()
        return schema(action="next_question"), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake_complete_json)
    monkeypatch.setattr(settings, "max_sessions_per_day", 1)
    monkeypatch.setattr(settings, "max_answers_per_session", 1)
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            grant_consent(client, headers)
            first = client.post("/api/v1/interviews", json={"language": "fr"}, headers=headers)
            assert first.status_code == 200
            second = client.post("/api/v1/interviews", json={"language": "fr"}, headers=headers)
            assert second.status_code == 429
            assert second.json()["error"]["code"] == "DAILY_SESSION_LIMIT"

            interview_id = first.json()["id"]
            turn = client.post(f"/api/v1/interviews/{interview_id}/start", headers=headers).json()["turn"]
            answer = {
                "event_id": str(uuid4()),
                "question_id": turn["question_id"],
                "transcript_raw": "a",
                "transcript_confirmed": "answer one",
                "input_method": "typed",
            }
            assert (
                client.post(
                    f"/api/v1/interviews/{interview_id}/answers", json=answer, headers=headers
                ).status_code
                == 200
            )
            next_turn = client.get(f"/api/v1/interviews/{interview_id}", headers=headers).json()["turns"][-1]
            blocked = client.post(
                f"/api/v1/interviews/{interview_id}/answers",
                json={**answer, "event_id": str(uuid4()), "question_id": next_turn["question_id"]},
                headers=headers,
            )
            assert blocked.status_code == 429
            assert blocked.json()["error"]["code"] == "SESSION_ANSWER_LIMIT"
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_start_returns_a_recoverable_error_when_planning_times_out(monkeypatch) -> None:
    email = f"phase4-timeout-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    settings = get_settings()

    async def slow_complete_json(system_prompt, user_prompt, schema, max_tokens, context=None):
        await asyncio.sleep(5)
        raise AssertionError("should have been cancelled")

    monkeypatch.setattr(interview_graph, "complete_json", slow_complete_json)
    monkeypatch.setattr(settings, "interview_start_timeout_seconds", 0.2)
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            interview_id = client.post("/api/v1/interviews", json={"language": "fr"}, headers=headers).json()[
                "id"
            ]
            response = client.post(f"/api/v1/interviews/{interview_id}/start", headers=headers)
            assert response.status_code == 504
            assert response.json()["error"]["code"] == "INTERVIEW_START_TIMEOUT"
            detail = client.get(f"/api/v1/interviews/{interview_id}", headers=headers).json()
            assert detail["status"] == "created"
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_active_interview_can_resume_and_end_idempotently(monkeypatch) -> None:
    email = f"phase4-resume-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}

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

    monkeypatch.setattr(interview_graph, "complete_json", fake_complete_json)
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)
            grant_consent(client, headers)
            retention = client.post(
                "/api/v1/consent",
                json={"purpose": "history_retention", "decision": "declined"},
                headers=headers,
            )
            assert retention.status_code == 201
            interview_id = client.post(
                "/api/v1/interviews", json={"language": "fr", "max_questions": 2}, headers=headers
            ).json()["id"]

            created_detail = client.get(f"/api/v1/interviews/{interview_id}", headers=headers).json()
            assert created_detail["current_turn"] is None

            started = client.post(f"/api/v1/interviews/{interview_id}/start", headers=headers).json()["turn"]
            detail = client.get(f"/api/v1/interviews/{interview_id}", headers=headers).json()
            assert detail["status"] == "active"
            assert detail["current_turn"]["question_id"] == started["question_id"]
            assert detail["progress"]["question_index"] == 1

            end_path = f"/api/v1/interviews/{interview_id}/end"
            ended = client.post(end_path, headers=headers)
            assert ended.status_code == 200
            assert ended.json()["status"] == "complete"
            assert ended.json()["turn"]["kind"] == "closing"
            retried = client.post(end_path, headers=headers)
            assert retried.status_code == 200
            assert retried.json() == ended.json()
            closed = client.get(f"/api/v1/interviews/{interview_id}", headers=headers).json()
            assert closed["status"] == "complete"
            assert closed["current_turn"] is None
            assert closed["turns"] == closed["answers"] == []
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
