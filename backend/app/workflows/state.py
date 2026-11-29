"""Typed interview state and LLM contracts for the planned interview graph.

State holds ids and compact summaries only: never audio, never full CV text.
"""

from typing import Literal, TypedDict

from pydantic import BaseModel, Field

Language = Literal["en", "fr", "es", "ar"]
InterviewType = Literal["technical", "hr", "behavioral"]
TurnKind = Literal["opening", "question", "follow_up", "closing"]


class InterviewerTurn(BaseModel):
    turn_id: str
    question_id: str
    kind: TurnKind
    text: str
    language: Language


class PlannedQuestion(BaseModel):
    id: str = Field(min_length=1, max_length=16)
    topic: str = Field(min_length=1, max_length=120)
    prompt: str = Field(min_length=5, max_length=600)
    type: Literal["technical", "hr", "behavioral", "situational"]
    expected_concepts: list[str] = Field(default_factory=list, max_length=10)


class Plan(BaseModel):
    questions: list[PlannedQuestion] = Field(min_length=1, max_length=10)


class DecisionOutput(BaseModel):
    action: Literal["follow_up", "next_question", "end"]
    text: str = ""
    note: str = Field(default="", max_length=160)


class InterviewLimits(BaseModel):
    max_questions: int = Field(default=3, ge=1, le=10)
    max_follow_ups_per_question: int = Field(default=1, ge=0, le=3)
    duration_limit_seconds: int = Field(default=1800, ge=60, le=3600)


class InterviewState(TypedDict, total=False):
    interview_id: str
    user_id: str
    thread_id: str
    candidate_profile_snapshot: str
    job_description_snapshot: str
    language: Language
    interview_type: InterviewType
    difficulty: str
    interview_plan: list[dict]
    current_question_id: str
    current_question: str
    current_expected_concepts: list[str]
    already_asked: str
    question_index: int
    max_questions: int
    max_follow_ups: int
    follow_up_count: int
    answer_event_id: str
    candidate_answer: str
    current_turn: dict
    pending_follow_up: str
    progress_summary: str
    route: str
    status: Literal["active", "complete"]
    usage: list[dict]
