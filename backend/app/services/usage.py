"""Record privacy-minimized LLM usage. Never stores prompt or response text."""

import logging
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.session import SessionFactory
from app.models import UsageRecord

logger = logging.getLogger("interviewai.usage")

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


async def record_usage(
    context,
    settings: Settings,
    attempt: int,
    usage,
    latency_ms: int,
    status: str,
    error_code: str | None,
) -> None:
    if context is None:
        return
    try:
        async with SessionFactory() as db:
            db.add(
                UsageRecord(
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
            )
            await db.commit()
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
