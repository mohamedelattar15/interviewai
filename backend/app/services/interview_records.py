from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import AnswerEvaluation, AnswerEvent, InterviewQuestion, InterviewSession
from app.schemas.interview import (
    EvaluationSummary,
    InterviewDetail,
    InterviewSummary,
    Progress,
    ReportResponse,
    StoredAnswer,
)
from app.services.evaluation import build_report
from app.workflows.state import InterviewerTurn


async def owned_interview(db: AsyncSession, interview_id: UUID, user_id: UUID, lock: bool = False):
    statement = select(InterviewSession).where(
        InterviewSession.id == interview_id, InterviewSession.user_id == user_id
    )
    if lock:
        statement = statement.with_for_update()
    interview = await db.scalar(statement)
    if interview is None:
        raise HTTPException(status_code=404, detail="SESSION_NOT_FOUND")
    return interview


def summary(interview: InterviewSession) -> InterviewSummary:
    return InterviewSummary(
        id=interview.id,
        status=interview.status,
        language=interview.language,
        interview_type=interview.interview_type,
        difficulty=interview.difficulty,
        max_questions=interview.max_questions,
        created_at=interview.created_at,
        started_at=interview.started_at,
        finished_at=interview.finished_at,
    )


async def list_interviews(db: AsyncSession, user_id: UUID) -> list[InterviewSummary]:
    rows = await db.scalars(
        select(InterviewSession)
        .where(InterviewSession.user_id == user_id)
        .order_by(InterviewSession.created_at.desc())
    )
    return [summary(interview) for interview in rows]


async def interview_detail(
    db: AsyncSession, interview_id: UUID, user_id: UUID, graph=None
) -> InterviewDetail:
    interview = await owned_interview(db, interview_id, user_id)
    questions = await db.scalars(
        select(InterviewQuestion)
        .where(InterviewQuestion.session_id == interview.id)
        .order_by(InterviewQuestion.sequence_no)
    )
    answers = await db.scalars(
        select(AnswerEvent).where(AnswerEvent.session_id == interview.id).order_by(AnswerEvent.created_at)
    )
    current_turn = None
    progress = None
    if graph is not None and interview.status == "active":
        snapshot = await graph.aget_state({"configurable": {"thread_id": str(interview.thread_id)}})
        values = snapshot.values or {}
        if values.get("current_turn"):
            current_turn = InterviewerTurn.model_validate(values["current_turn"])
            progress = Progress(
                question_index=min(values.get("question_index", 0) + 1, interview.max_questions),
                max_questions=interview.max_questions,
            )
    return InterviewDetail(
        current_turn=current_turn,
        progress=progress,
        **summary(interview).model_dump(),
        turns=[
            InterviewerTurn(
                turn_id=str(question.id),
                question_id=str(question.id),
                kind=question.question_type,
                text=question.prompt,
                language=interview.language,
            )
            for question in questions
        ],
        answers=[
            StoredAnswer(
                question_id=answer.question_id,
                transcript_confirmed=answer.transcript_confirmed,
                input_method=answer.input_method,
                created_at=answer.created_at,
            )
            for answer in answers
        ],
    )


async def session_report(db: AsyncSession, interview_id: UUID, user_id: UUID) -> ReportResponse:
    await owned_interview(db, interview_id, user_id)
    report = await build_report(interview_id)
    if report is None:
        raise HTTPException(status_code=409, detail="REPORT_NOT_READY")
    return ReportResponse(session_id=str(interview_id), **report)


async def session_evaluations(db: AsyncSession, interview_id: UUID, user_id: UUID) -> list[EvaluationSummary]:
    await owned_interview(db, interview_id, user_id)
    rows = await db.scalars(
        select(AnswerEvaluation)
        .join(AnswerEvent, AnswerEvent.id == AnswerEvaluation.answer_event_id)
        .where(AnswerEvent.session_id == interview_id)
        .order_by(AnswerEvaluation.created_at)
    )
    return [
        EvaluationSummary(
            answer_event_id=row.answer_event_id,
            rubric_version=row.rubric_version,
            status=row.status,
            dimensions=row.evidence_json.get("dimensions", []),
            strengths=row.evidence_json.get("strengths", []),
            weaknesses=row.evidence_json.get("weaknesses", []),
            limitations=row.evidence_json.get("limitations", []),
        )
        for row in rows
    ]
