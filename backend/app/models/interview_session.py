from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.answer_event import AnswerEvent
    from app.models.interview_question import InterviewQuestion
    from app.models.interview_report import InterviewReport
    from app.models.user import User


class InterviewSession(Base):
    __tablename__ = "interview_sessions"
    __table_args__ = (Index("ix_interview_sessions_user_created", "user_id", "created_at"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(24), default="created", server_default="created", nullable=False
    )
    language: Mapped[str] = mapped_column(String(8), nullable=False)
    interview_type: Mapped[str] = mapped_column(String(24), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(24), nullable=False)
    max_questions: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_limit_seconds: Mapped[int] = mapped_column(Integer, nullable=False)
    thread_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), unique=True, default=uuid4, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    user: Mapped["User"] = relationship(back_populates="interviews")
    questions: Mapped[list["InterviewQuestion"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", passive_deletes=True
    )
    answers: Mapped[list["AnswerEvent"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", passive_deletes=True
    )
    report: Mapped["InterviewReport | None"] = relationship(
        back_populates="session", cascade="all, delete-orphan", passive_deletes=True, uselist=False
    )
