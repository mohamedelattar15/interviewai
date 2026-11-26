"""Coordinated deletion of interview and account data.

Relational rows cascade from users and sessions, but files and LangGraph
checkpoints live outside that cascade and are removed explicitly.
"""

import logging
from uuid import UUID

from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import CvDocument, InterviewSession, User
from app.services.cv_storage import remove_stored_file

logger = logging.getLogger("interviewai.deletion")


async def delete_thread_checkpoints(db: AsyncSession, thread_ids: list[str]) -> int:
    """Delete every checkpoint row for the given threads.

    Checkpoint tables are written by the LangGraph saver on its own connection,
    so this must not run inside the transaction that deleted the session.
    """
    if not thread_ids:
        return 0
    removed = 0
    for thread_id in thread_ids:
        for table in ("checkpoint_writes", "checkpoint_blobs", "checkpoints"):
            result = await db.execute(
                text(f"DELETE FROM {table} WHERE thread_id = :thread_id"), {"thread_id": str(thread_id)}
            )
            removed += result.rowcount or 0
        await db.commit()
    return removed


async def delete_interview(db: AsyncSession, interview_id: UUID, user_id: UUID) -> None:
    interview = await db.scalar(
        select(InterviewSession).where(
            InterviewSession.id == interview_id, InterviewSession.user_id == user_id
        )
    )
    if interview is None:
        return
    thread_id = str(interview.thread_id)
    await db.delete(interview)
    await db.commit()
    await delete_thread_checkpoints(db, [thread_id])


async def delete_account(db: AsyncSession, user: User) -> None:
    thread_ids = [
        str(thread_id)
        for thread_id in await db.scalars(
            select(InterviewSession.thread_id).where(InterviewSession.user_id == user.id)
        )
    ]
    storage_keys = [
        key for key in await db.scalars(select(CvDocument.storage_key).where(CvDocument.user_id == user.id))
    ]
    await db.execute(delete(User).where(User.id == user.id))
    await db.commit()
    await delete_thread_checkpoints(db, thread_ids)
    for key in storage_keys:
        remove_stored_file(key)
    logger.info("account_deleted interviews=%s files=%s", len(thread_ids), len(storage_keys))
