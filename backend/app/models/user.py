from typing import TYPE_CHECKING

from fastapi_users_db_sqlalchemy import SQLAlchemyBaseUserTableUUID
from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.candidate_profile import CandidateProfile
    from app.models.cv_document import CvDocument
    from app.models.interview_session import InterviewSession
    from app.models.job_description import JobDescription


class User(SQLAlchemyBaseUserTableUUID, Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role IN ('candidate', 'admin')", name="ck_users_role"),)

    role: Mapped[str] = mapped_column(
        String(32), default="candidate", server_default="candidate", nullable=False
    )
    profile: Mapped["CandidateProfile | None"] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True, uselist=False
    )
    interviews: Mapped[list["InterviewSession"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    job_descriptions: Mapped[list["JobDescription"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    cv_documents: Mapped[list["CvDocument"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
