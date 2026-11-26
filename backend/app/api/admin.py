from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import current_active_user
from app.db.session import get_async_session
from app.models import UsageRecord, User
from app.services.usage import usage_summary

router = APIRouter(prefix="/admin/llm", tags=["admin"])


async def require_admin(user: User = Depends(current_active_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="ADMIN_ONLY")
    return user


def bounded_range(days: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=max(1, min(days, 90)))


@router.get("/usage/summary")
async def summary(
    days: int = Query(default=7, ge=1, le=90),
    db: AsyncSession = Depends(get_async_session),
    _: User = Depends(require_admin),
) -> dict:
    since = bounded_range(days)
    return {"since": since.isoformat(), **(await usage_summary(db, since=since))}


@router.get("/usage/requests")
async def requests(
    days: int = Query(default=7, ge=1, le=90),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_async_session),
    _: User = Depends(require_admin),
) -> list[dict]:
    since = bounded_range(days)
    rows = await db.scalars(
        select(UsageRecord)
        .where(UsageRecord.created_at >= since)
        .order_by(UsageRecord.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    return [
        {
            "request_id": row.request_id,
            "provider": row.provider,
            "model_name": row.model_name,
            "task": row.task,
            "language": row.language,
            "prompt_version": row.prompt_version,
            "attempt": row.attempt,
            "input_tokens": row.input_tokens,
            "output_tokens": row.output_tokens,
            "latency_ms": row.latency_ms,
            "status": row.status,
            "error_code": row.error_code,
            "price_schedule_version": row.price_schedule_version,
            "estimated_cost": float(row.estimated_cost) if row.estimated_cost is not None else None,
            "created_at": row.created_at.isoformat(),
        }
        for row in rows
    ]
