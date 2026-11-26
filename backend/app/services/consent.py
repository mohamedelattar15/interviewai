"""Versioned privacy notice and consent decisions."""

import hashlib
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ConsentRecord, User

NOTICE_PATH = Path(__file__).resolve().parents[1] / "core" / "privacy_notice.txt"


def notice_text() -> str:
    return NOTICE_PATH.read_text(encoding="utf-8")


def notice_version() -> str:
    return hashlib.sha256(notice_text().encode("utf-8")).hexdigest()[:12]


async def latest_decision(db: AsyncSession, user_id, purpose: str) -> str | None:
    return await db.scalar(
        select(ConsentRecord.decision)
        .where(
            ConsentRecord.user_id == user_id,
            ConsentRecord.purpose == purpose,
            ConsentRecord.notice_version == notice_version(),
        )
        .order_by(ConsentRecord.recorded_at.desc())
        .limit(1)
    )


async def record_decision(db: AsyncSession, user: User, purpose: str, decision: str) -> None:
    db.add(
        ConsentRecord(
            user_id=user.id,
            purpose=purpose,
            notice_version=notice_version(),
            decision=decision,
        )
    )
    await db.commit()


async def require_processing_consent(db: AsyncSession, user: User) -> None:
    if await latest_decision(db, user.id, "processing") != "granted":
        raise HTTPException(status_code=403, detail="CONSENT_REQUIRED")


async def history_retention_granted(db: AsyncSession, user: User) -> bool:
    return await latest_decision(db, user.id, "history_retention") == "granted"
