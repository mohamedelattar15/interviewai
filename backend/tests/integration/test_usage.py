import asyncio
import sys
from decimal import Decimal
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update

from app.core.config import get_settings
from app.db.session import SessionFactory, engine
from app.main import app
from app.models import UsageRecord, User
from app.services.llm import TokenUsage, UsageContext
from app.services.usage import estimate_cost, record_usage

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

FRONTEND_ORIGIN = "http://localhost:3000"
PASSWORD = "ExamplePass1234!Local"


class FakeUsage:
    input_tokens = 1000
    output_tokens = 2000


def test_cost_estimate_uses_the_stored_price_schedule() -> None:
    assert estimate_cost(1_000_000, 0) == Decimal("0.30")
    assert estimate_cost(0, 1_000_000) == Decimal("1.20")
    assert estimate_cost(None, None) is None


def test_usage_is_recorded_without_content_and_admin_access_is_restricted() -> None:
    email = f"phase6-usage-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)

            async def seed() -> dict:
                await engine.dispose()
                async with SessionFactory() as session:
                    user_id = await session.scalar(select(User.id).where(User.email == email))
                    await record_usage(
                        UsageContext(task="decide", prompt_version="test-v1", user_id=user_id, language="fr"),
                        get_settings(),
                        0,
                        FakeUsage(),
                        120,
                        "ok",
                        None,
                    )
                    row = await session.scalar(select(UsageRecord).where(UsageRecord.user_id == user_id))
                    payload = row.__dict__.copy()
                await engine.dispose()
                return payload

            row = asyncio.run(seed(), loop_factory=asyncio.SelectorEventLoop)
            assert row["input_tokens"] == 1000
            assert float(row["estimated_cost"]) > 0
            assert "transcript" not in row
            assert "prompt" not in row

            mine = client.get("/api/v1/usage")
            assert mine.status_code == 200
            assert mine.json()["calls"] == 1
            assert mine.json()["cost_is_estimate"] is True

            assert client.get("/api/v1/admin/llm/usage/summary").status_code == 403
            assert client.get("/api/v1/admin/llm/usage/requests").status_code == 403

            async def promote() -> None:
                await engine.dispose()
                async with SessionFactory() as session:
                    await session.execute(update(User).where(User.email == email).values(role="admin"))
                    await session.commit()
                await engine.dispose()

            asyncio.run(promote(), loop_factory=asyncio.SelectorEventLoop)
            summary = client.get("/api/v1/admin/llm/usage/summary")
            assert summary.status_code == 200
            assert summary.json()["calls"] >= 1
            requests = client.get("/api/v1/admin/llm/usage/requests?limit=5")
            assert requests.status_code == 200
            item = requests.json()[0]
            assert set(item) == {
                "request_id",
                "provider",
                "model_name",
                "task",
                "language",
                "prompt_version",
                "attempt",
                "input_tokens",
                "output_tokens",
                "latency_ms",
                "status",
                "error_code",
                "price_schedule_version",
                "estimated_cost",
                "created_at",
            }
            assert client.get("/api/v1/admin/llm/usage/summary?days=500").status_code == 422
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)


def test_personal_dashboard_aggregates_usage(monkeypatch) -> None:
    email = f"phase6-dash-{uuid4().hex}@example.com"
    headers = {"Origin": FRONTEND_ORIGIN}
    try:
        with TestClient(app) as client:
            client.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD}, headers=headers)
            client.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}, headers=headers)

            async def seed() -> None:
                await engine.dispose()
                async with SessionFactory() as session:
                    user_id = await session.scalar(select(User.id).where(User.email == email))
                    assert user_id is not None
                    for task, latency in (("decide", 50), ("decide", 100), ("evaluate", 300)):
                        failed = task == "evaluate"
                        await record_usage(
                            UsageContext(task=task, prompt_version="test-v1", user_id=user_id),
                            get_settings(),
                            0,
                            TokenUsage() if failed else FakeUsage(),
                            latency,
                            "failed" if failed else "ok",
                            "TIMEOUT" if failed else None,
                        )
                await engine.dispose()

            asyncio.run(seed(), loop_factory=asyncio.SelectorEventLoop)

            response = client.get("/api/v1/usage/dashboard?days=7")
            assert response.status_code == 200
            body = response.json()
            assert body["totals"]["requests"] == 3
            assert body["totals"]["input_tokens"] == 2000
            assert body["totals"]["output_tokens"] == 4000
            assert body["totals"]["estimated_requests"] == 2
            assert body["totals"]["average_latency_ms"] == 150
            assert body["totals"]["p95_latency_ms"] == 300
            assert body["totals"]["latency_samples"] == 3
            assert body["totals"]["success_rate"] == 0.6667
            assert body["totals"]["failures"] == 1
            assert body["cost_is_estimate"] is True
            assert body["by_model"][0]["requests"] == 3
            assert [(task["task"], task["requests"], task["failures"]) for task in body["by_task"]] == [
                ("decide", 2, 0),
                ("evaluate", 1, 1),
            ]
            assert body["by_task"][1]["estimated_cost"] is None
            assert sum(point["requests"] for point in body["series"]) == 3
            assert sum(point["failures"] for point in body["series"]) == 1

            recent = client.get("/api/v1/usage/requests?days=7")
            assert recent.status_code == 200
            assert [row["error_code"] for row in recent.json() if row["status"] == "failed"] == ["TIMEOUT"]

            empty = client.get("/api/v1/usage/dashboard?days=0")
            assert empty.status_code == 200
            assert empty.json()["totals"]["requests"] >= 3
    finally:

        async def cleanup() -> None:
            async with SessionFactory() as session:
                await session.execute(delete(User).where(User.email == email))
                await session.commit()
            await engine.dispose()

        asyncio.run(cleanup(), loop_factory=asyncio.SelectorEventLoop)
