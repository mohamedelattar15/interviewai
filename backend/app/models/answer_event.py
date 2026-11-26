from datetime import datetime
from typing import TYPE_CHECKING, Any
from uuid import UUID, uuid4

from sqlalchemy import JSON, DateTime, ForeignKey, String, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.answer_evaluation import AnswerEvaluation
    from app.models.interview_session import InterviewSession


class AnswerEvent(Base):
    __tablename__ = "answer_events"
    __table_args__ = (UniqueConstraint("session_id", "event_key", name="uq_answers_session_event"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    session_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False
    )
    question_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("interview_questions.id", ondelete="CASCADE"), nullable=False
    )
    event_key: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    transcript_raw: Mapped[str] = mapped_column(String(5000), nullable=False)
    transcript_confirmed: Mapped[str] = mapped_column(String(5000), nullable=False)
    input_method: Mapped[str] = mapped_column(String(12), nullable=False)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    response_json: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    session: Mapped["InterviewSession"] = relationship(back_populates="answers")
    evaluations: Mapped[list["AnswerEvaluation"]] = relationship(
        back_populates="answer", cascade="all, delete-orphan", passive_deletes=True
    )
