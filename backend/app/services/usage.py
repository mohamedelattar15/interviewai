"""Record privacy-minimized LLM usage. Never stores prompt or response text."""

import asyncio
import logging
from collections.abc import Callable, Sequence
from datetime import datetime, timezone
from decimal import Decimal
from math import ceil
from typing import TYPE_CHECKING
from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.session import SessionFactory
from app.models import UsageRecord

if TYPE_CHECKING:
    from app.services.llm import TokenUsage, UsageContext

logger = logging.getLogger("interviewai.usage")
UsageSink = Callable[[UsageRecord], None]
DEFERRED_USAGE_TIMEOUT_SECONDS = 2.0

PRICE_SCHEDULE_VERSION = "2026-11-24"
PRICE_PER_MILLION_INPUT = Decimal("0.30")
PRICE_PER_MILLION_OUTPUT = Decimal("1.20")


def estimate_cost(input_tokens: int | None, output_tokens: int | None) -> Decimal | None:
    if input_tokens is None and output_tokens is None:
        return None
    return (
        Decimal(input_tokens or 0) * PRICE_PER_MILLION_INPUT
        + Decimal(output_tokens or 0) * PRICE_PER_MILLION_OUTPUT
    ) / Decimal(1_000_000)


async def _write_usage_records(records: Sequence[UsageRecord]) -> None:
    async with SessionFactory() as db:
        db.add_all(records)
        await db.commit()


async def flush_deferred_usage(records: Sequence[UsageRecord]) -> None:
    # Write after the interview transaction releases its lock.
    try:
        async with asyncio.timeout(DEFERRED_USAGE_TIMEOUT_SECONDS):
            await _write_usage_records(records)
    except Exception as exc:
        logger.warning("deferred_usage_failed count=%s error=%s", len(records), type(exc).__name__)


async def record_usage(
    context: "UsageContext | None",
    settings: Settings,
    attempt: int,
    usage: "TokenUsage",
    latency_ms: int,
    status: str,
    error_code: str | None,
) -> None:
    if context is None:
        return
    try:
        record = UsageRecord(
            user_id=context.user_id,
            session_id=context.session_id,
            request_id=uuid4().hex,
            provider="deepseek",
            model_name=settings.llm_model_fast,
            task=context.task,
            language=context.language,
            prompt_version=context.prompt_version,
            attempt=attempt,
            input_tokens=usage.input_tokens,
            output_tokens=usage.output_tokens,
            latency_ms=latency_ms,
            status=status,
            error_code=error_code,
            price_schedule_version=PRICE_SCHEDULE_VERSION,
            estimated_cost=estimate_cost(usage.input_tokens, usage.output_tokens),
        )
        if context.usage_sink is not None:
            context.usage_sink(record)
        else:
            await _write_usage_records((record,))
    except Exception as exc:
        logger.warning("usage_record_failed error=%s", type(exc).__name__)


async def usage_summary(db: AsyncSession, user_id=None, since=None) -> dict:
    statement = select(
        func.count(UsageRecord.id),
        func.coalesce(func.sum(UsageRecord.input_tokens), 0),
        func.coalesce(func.sum(UsageRecord.output_tokens), 0),
        func.coalesce(func.sum(UsageRecord.estimated_cost), 0),
        func.coalesce(func.avg(UsageRecord.latency_ms), 0),
    )
    if user_id is not None:
        statement = statement.where(UsageRecord.user_id == user_id)
    if since is not None:
        statement = statement.where(UsageRecord.created_at >= since)
    calls, input_tokens, output_tokens, cost, avg_latency = (await db.execute(statement)).one()
    failures_statement = select(func.count(UsageRecord.id)).where(UsageRecord.status == "failed")
    if user_id is not None:
        failures_statement = failures_statement.where(UsageRecord.user_id == user_id)
    if since is not None:
        failures_statement = failures_statement.where(UsageRecord.created_at >= since)
    failures = await db.scalar(failures_statement)
    return {
        "calls": calls,
        "input_tokens": int(input_tokens),
        "output_tokens": int(output_tokens),
        "estimated_cost": float(cost),
        "average_latency_ms": int(avg_latency),
        "failures": failures or 0,
        "price_schedule_version": PRICE_SCHEDULE_VERSION,
        "cost_is_estimate": True,
    }


def _bucket_key(created_at, granularity: str) -> str:
    if granularity == "hour":
        return created_at.strftime("%Y-%m-%dT%H:00")
    return created_at.strftime("%Y-%m-%d")


async def usage_dashboard(db: AsyncSession, user_id, since=None) -> dict:
    """Aggregate recorded operations and keep track of cost and latency coverage."""
    statement = select(UsageRecord).where(UsageRecord.user_id == user_id)
    if since is not None:
        statement = statement.where(UsageRecord.created_at >= since)
    rows = list(await db.scalars(statement.order_by(UsageRecord.created_at)))

    granularity = "hour" if since is not None and (datetime.now(timezone.utc) - since).days < 2 else "day"
    series: dict[str, dict] = {}
    by_model: dict[str, dict] = {}
    by_task: dict[str, dict] = {}
    latencies: list[int] = []
    totals = {
        "requests": len(rows),
        "input_tokens": 0,
        "output_tokens": 0,
        "estimated_cost": 0.0,
        "estimated_requests": 0,
        "successes": 0,
        "failures": 0,
    }
    for row in rows:
        key = _bucket_key(row.created_at, granularity)
        bucket = series.setdefault(
            key,
            {
                "bucket": key,
                "requests": 0,
                "failures": 0,
                "input_tokens": 0,
                "output_tokens": 0,
                "estimated_cost": 0.0,
            },
        )
        failed = row.status != "ok"
        tokens = (row.input_tokens or 0) + (row.output_tokens or 0)
        bucket["requests"] += 1
        bucket["failures"] += failed
        bucket["input_tokens"] += row.input_tokens or 0
        bucket["output_tokens"] += row.output_tokens or 0
        cost = float(row.estimated_cost) if row.estimated_cost is not None else 0.0
        bucket["estimated_cost"] += cost

        model = by_model.setdefault(
            row.model_name,
            {
                "model": row.model_name,
                "provider": row.provider,
                "requests": 0,
                "tokens": 0,
                "estimated_cost": 0.0,
            },
        )
        model["requests"] += 1
        model["tokens"] += tokens
        model["estimated_cost"] += cost

        task = by_task.setdefault(
            row.task,
            {"task": row.task, "requests": 0, "failures": 0, "tokens": 0, "estimated_cost": None},
        )
        task["requests"] += 1
        task["failures"] += failed
        task["tokens"] += tokens
        if row.estimated_cost is not None:
            task["estimated_cost"] = (task["estimated_cost"] or 0.0) + cost
            totals["estimated_requests"] += 1

        totals["input_tokens"] += row.input_tokens or 0
        totals["output_tokens"] += row.output_tokens or 0
        totals["estimated_cost"] += cost
        if row.latency_ms is not None:
            latencies.append(row.latency_ms)
        totals["failures"] += failed
        totals["successes"] += not failed

    completed = totals["successes"] + totals["failures"]
    latencies.sort()
    for task in by_task.values():
        if task["estimated_cost"] is not None:
            task["estimated_cost"] = round(task["estimated_cost"], 6)
    return {
        "since": since.isoformat() if since else None,
        "granularity": granularity,
        "totals": {
            "requests": totals["requests"],
            "input_tokens": totals["input_tokens"],
            "output_tokens": totals["output_tokens"],
            "estimated_cost": round(totals["estimated_cost"], 6),
            "estimated_requests": totals["estimated_requests"],
            "average_latency_ms": round(sum(latencies) / len(latencies)) if latencies else None,
            "latency_samples": len(latencies),
            "p95_latency_ms": latencies[ceil(0.95 * len(latencies)) - 1] if latencies else None,
            "success_rate": round(totals["successes"] / completed, 4) if completed else None,
            "failures": totals["failures"],
        },
        "series": [series[key] for key in sorted(series)],
        "by_model": sorted(by_model.values(), key=lambda item: item["requests"], reverse=True),
        "by_task": sorted(by_task.values(), key=lambda item: (-item["requests"], item["task"])),
        "price_schedule_version": PRICE_SCHEDULE_VERSION,
        "cost_is_estimate": True,
    }


async def usage_recent_requests(db: AsyncSession, user_id, since=None, limit: int = 50) -> list[dict]:
    statement = select(UsageRecord).where(UsageRecord.user_id == user_id)
    if since is not None:
        statement = statement.where(UsageRecord.created_at >= since)
    rows = await db.scalars(statement.order_by(UsageRecord.created_at.desc()).limit(limit))
    return [
        {
            "created_at": row.created_at.isoformat(),
            "provider": row.provider,
            "model_name": row.model_name,
            "task": row.task,
            "input_tokens": row.input_tokens,
            "output_tokens": row.output_tokens,
            "latency_ms": row.latency_ms,
            "status": row.status,
            "error_code": row.error_code,
            "estimated_cost": float(row.estimated_cost) if row.estimated_cost is not None else None,
        }
        for row in rows
    ]
