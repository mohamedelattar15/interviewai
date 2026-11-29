from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.workflows.state import InterviewerTurn, InterviewType, Language


class CreateInterviewRequest(BaseModel):
    language: Language = "en"
    interview_type: InterviewType = "technical"
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    max_questions: int = Field(default=3, ge=1, le=10)
    duration_limit_seconds: int = Field(default=1800, ge=60, le=3600)


class StartInterviewRequest(BaseModel):
    job_description_id: UUID | None = None


class CreateInterviewResponse(BaseModel):
    id: UUID
    status: Literal["created"]
    language: Language
    interview_type: InterviewType
    difficulty: str
    max_questions: int
    duration_limit_seconds: int
    created_at: datetime


class AnswerRequest(BaseModel):
    event_id: UUID
    question_id: UUID
    transcript_raw: str = Field(max_length=5000)
    transcript_confirmed: str = Field(min_length=1, max_length=5000)
    input_method: Literal["speech", "typed"]
    started_at: datetime | None = None
    completed_at: datetime | None = None

    @field_validator("transcript_confirmed")
    @classmethod
    def require_non_whitespace_answer(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("The confirmed answer must not be blank.")
        return normalized


class Progress(BaseModel):
    question_index: int
    max_questions: int


class TurnResponse(BaseModel):
    accepted: bool = True
    interview_id: UUID
    status: Literal["active", "complete"]
    turn: InterviewerTurn
    progress: Progress


class InterviewSummary(BaseModel):
    id: UUID
    status: str
    language: Language
    interview_type: InterviewType
    difficulty: str
    max_questions: int
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class InterviewDetail(InterviewSummary):
    turns: list[InterviewerTurn]
    answers: list["StoredAnswer"]
    current_turn: InterviewerTurn | None = None
    progress: Progress | None = None


class StoredAnswer(BaseModel):
    question_id: UUID
    transcript_confirmed: str
    input_method: Literal["speech", "typed"]
    created_at: datetime


class EvaluationSummary(BaseModel):
    answer_event_id: UUID
    rubric_version: str
    status: str
    dimensions: list[dict]
    strengths: list[str] = []
    weaknesses: list[str] = []
    limitations: list[str]


class ReportResponse(BaseModel):
    session_id: str
    summary: str
    strengths: list[str]
    improvement_areas: list[str]
    practice_suggestions: list[str]
    per_question: list[dict]
    limitations: list[str]
    missing_evaluations: int
