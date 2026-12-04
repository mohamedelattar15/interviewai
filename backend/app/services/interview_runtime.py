import asyncio
import logging
from datetime import datetime, timedelta, timezone
from time import perf_counter
from uuid import UUID, uuid5

from fastapi import BackgroundTasks, HTTPException
from langgraph.types import Command
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models import (
    AnswerEvent,
    CandidateProfile,
    InterviewQuestion,
    InterviewSession,
    JobDescription,
    UsageRecord,
    User,
)
from app.schemas.interview import (
    AnswerRequest,
    CreateInterviewRequest,
    CreateInterviewResponse,
    Progress,
    TurnResponse,
)
from app.services.consent import history_retention_granted, require_processing_consent
from app.services.deletion import delete_thread_checkpoints
from app.services.evaluation import build_report, evaluate_answer
from app.services.interview_records import owned_interview
from app.services.usage import UsageSink, flush_deferred_usage
from app.workflows.interview_graph import CLOSING, InterviewRunContext
from app.workflows.state import InterviewerTurn

logger = logging.getLogger("interviewai.interviews")


def graph_config(session: InterviewSession) -> dict:
    return {"configurable": {"thread_id": str(session.thread_id)}}


def turn_response(interview: InterviewSession, values: dict) -> TurnResponse:
    index = min(values.get("question_index", 0) + 1, interview.max_questions)
    return TurnResponse(
        interview_id=interview.id,
        status=values.get("status", "active"),
        turn=InterviewerTurn.model_validate(values["current_turn"]),
        progress=Progress(question_index=index, max_questions=interview.max_questions),
    )


async def persist_turn(
    db: AsyncSession,
    interview: InterviewSession,
    values: dict,
    parent_id: UUID | None = None,
) -> None:
    turn = values.get("current_turn")
    if not turn:
        return
    turn_id = UUID(turn["question_id"])
    existing = await db.get(InterviewQuestion, turn_id)
    if existing:
        return
    last_sequence = await db.scalar(
        select(func.max(InterviewQuestion.sequence_no)).where(InterviewQuestion.session_id == interview.id)
    )
    db.add(
        InterviewQuestion(
            id=turn_id,
            session_id=interview.id,
            sequence_no=(last_sequence or 0) + 1,
            question_type=turn["kind"],
            prompt=turn["text"],
            parent_question_id=parent_id,
        )
    )


async def profile_snapshot(db: AsyncSession, user_id: UUID) -> str:
    profile = await db.scalar(select(CandidateProfile).where(CandidateProfile.user_id == user_id))
    if profile is None:
        return ""
    parts = [profile.headline or ""]
    if profile.skills_json:
        parts.append("Skills: " + ", ".join(profile.skills_json[:20]))
    for entry in profile.experience_json[:8]:
        parts.append(
            f"{entry.get('role', '')} at {entry.get('organization') or 'n/a'} "
            f"({entry.get('period') or 'n/a'}): {(entry.get('summary') or '')[:220]}"
        )
    for entry in profile.education_json[:4]:
        parts.append(f"{entry.get('degree', '')} at {entry.get('institution') or 'n/a'}")
    for entry in profile.projects_json[:5]:
        label = "Publication" if entry.get("kind") == "publication" else "Project"
        parts.append(
            f"{label}: {entry.get('name', '')} - {(entry.get('summary') or '')[:160]}"
            f" {entry.get('reference') or ''}".strip()
        )
    return "\n".join(part for part in parts if part)[:2500]


async def job_snapshot(db: AsyncSession, user_id: UUID, job_id: UUID | None = None) -> str:
    if job_id is not None:
        job = await db.scalar(
            select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user_id)
        )
    else:
        job = await db.scalar(
            select(JobDescription).where(JobDescription.user_id == user_id, JobDescription.is_active).limit(1)
        )
        if job is None:
            job = await db.scalar(
                select(JobDescription)
                .where(JobDescription.user_id == user_id)
                .order_by(JobDescription.created_at.desc())
            )
    if job is None:
        return ""
    return f"{job.title} ({job.company or 'n/a'}): {job.description_text}"[:1500]


async def create_interview(
    db: AsyncSession, user: User, payload: CreateInterviewRequest
) -> CreateInterviewResponse:
    await require_processing_consent(db, user)
    settings = get_settings()
    since = datetime.now(timezone.utc) - timedelta(days=1)
    created_today = await db.scalar(
        select(func.count(InterviewSession.id)).where(
            InterviewSession.user_id == user.id, InterviewSession.created_at >= since
        )
    )
    if (created_today or 0) >= settings.max_sessions_per_day:
        raise HTTPException(status_code=429, detail="DAILY_SESSION_LIMIT")
    interview = InterviewSession(
        user_id=user.id,
        language=payload.language,
        interview_type=payload.interview_type,
        difficulty=payload.difficulty,
        max_questions=payload.max_questions,
        duration_limit_seconds=payload.duration_limit_seconds,
    )
    db.add(interview)
    await db.commit()
    await db.refresh(interview)
    return CreateInterviewResponse(
        id=interview.id,
        status="created",
        language=payload.language,
        interview_type=payload.interview_type,
        difficulty=payload.difficulty,
        max_questions=payload.max_questions,
        duration_limit_seconds=payload.duration_limit_seconds,
        created_at=interview.created_at,
    )


async def previously_asked(db: AsyncSession, user_id: UUID) -> str:
    rows = await db.scalars(
        select(InterviewQuestion.prompt)
        .join(InterviewSession, InterviewSession.id == InterviewQuestion.session_id)
        .where(InterviewSession.user_id == user_id)
        .order_by(InterviewQuestion.id.desc())
        .limit(30)
    )
    prompts = [prompt.strip() for prompt in rows if prompt and prompt.strip()]
    return "\n".join(f"- {prompt[:160]}" for prompt in prompts) or "none"


async def initial_state(
    db: AsyncSession,
    interview: InterviewSession,
    user_id: UUID,
    job_description_id: UUID | None = None,
) -> dict:
    return {
        "interview_id": str(interview.id),
        "user_id": str(user_id),
        "thread_id": str(interview.thread_id),
        "candidate_profile_snapshot": await profile_snapshot(db, user_id),
        "job_description_snapshot": await job_snapshot(db, user_id, job_description_id),
        "language": interview.language,
        "interview_type": interview.interview_type,
        "difficulty": interview.difficulty,
        "question_index": 0,
        "max_questions": interview.max_questions,
        "max_follow_ups": 1,
        "follow_up_count": 0,
        "progress_summary": "",
        "already_asked": await previously_asked(db, user_id),
        "usage": [],
    }


async def start_interview(
    db: AsyncSession,
    graph,
    interview_id: UUID,
    user_id: UUID,
    job_description_id: UUID | None = None,
) -> TurnResponse:
    async with db.begin():
        interview = await owned_interview(db, interview_id, user_id, lock=True)
        config = graph_config(interview)
        if interview.status != "created":
            snapshot = await graph.aget_state(config)
            return turn_response(interview, snapshot.values)
        state = await initial_state(db, interview, user_id, job_description_id)
    logger.info("interview_planning interview_id=%s", interview_id)
    try:
        values = await asyncio.wait_for(
            graph.ainvoke(state, config),
            timeout=get_settings().interview_start_timeout_seconds,
        )
    except asyncio.TimeoutError as exc:
        logger.warning("interview_start_timeout interview_id=%s", interview_id)
        raise HTTPException(status_code=504, detail="INTERVIEW_START_TIMEOUT") from exc
    async with db.begin():
        interview = await owned_interview(db, interview_id, user_id, lock=True)
        if interview.status != "created":
            snapshot = await graph.aget_state(config)
            return turn_response(interview, snapshot.values)
        logger.info("interview_planned interview_id=%s", interview_id)
        interview.status = "active"
        interview.started_at = datetime.now(timezone.utc)
        await persist_turn(db, interview, values)
        return turn_response(interview, values)


def session_expired(interview: InterviewSession) -> bool:
    if interview.started_at is None:
        return False
    return datetime.now(timezone.utc) > interview.started_at + timedelta(
        seconds=interview.duration_limit_seconds
    )


async def submit_answer(
    db: AsyncSession,
    graph,
    interview_id: UUID,
    user_id: UUID,
    payload: AnswerRequest,
    background: BackgroundTasks | None = None,
) -> TurnResponse:
    started = perf_counter()
    expired = False
    deferred_usage: list[UsageRecord] = []
    try:
        async with db.begin():
            interview = await owned_interview(db, interview_id, user_id, lock=True)
            prior = await db.scalar(
                select(AnswerEvent).where(
                    AnswerEvent.session_id == interview.id, AnswerEvent.event_key == payload.event_id
                )
            )
            if prior:
                return TurnResponse.model_validate(prior.response_json)
            if interview.status != "active" or not interview.started_at:
                raise HTTPException(status_code=409, detail="SESSION_NOT_ACTIVE")
            answered = await db.scalar(
                select(func.count(AnswerEvent.id)).where(AnswerEvent.session_id == interview.id)
            )
            if (answered or 0) >= get_settings().max_answers_per_session:
                raise HTTPException(status_code=429, detail="SESSION_ANSWER_LIMIT")
            if session_expired(interview):
                interview.status = "complete"
                interview.finished_at = datetime.now(timezone.utc)
                expired = True
            response = (
                None
                if expired
                else await advance_interview(db, graph, interview, payload, deferred_usage.append)
            )
    except Exception:
        if deferred_usage:
            await flush_deferred_usage(deferred_usage)
        raise
    if expired:
        raise HTTPException(status_code=409, detail="SESSION_EXPIRED")
    if deferred_usage:
        if background is None:
            await flush_deferred_usage(deferred_usage)
        else:
            background.add_task(flush_deferred_usage, tuple(deferred_usage))
    if background is not None and response is not None:
        answer_event_id = await db.scalar(
            select(AnswerEvent.id).where(
                AnswerEvent.session_id == interview_id, AnswerEvent.event_key == payload.event_id
            )
        )
        if answer_event_id is not None:
            background.add_task(evaluate_answer, answer_event_id)
        if response.status == "complete":
            background.add_task(build_report, interview_id)
    logger.info(
        "answer_processed interview_id=%s event_id=%s latency_ms=%s status=%s",
        interview_id,
        payload.event_id,
        round((perf_counter() - started) * 1000),
        response.status,
    )
    return response


async def end_interview(
    db: AsyncSession,
    graph,
    interview_id: UUID,
    user_id: UUID,
    background: BackgroundTasks | None = None,
) -> TurnResponse:
    async with db.begin():
        interview = await owned_interview(db, interview_id, user_id, lock=True)
        config = graph_config(interview)
        snapshot = await graph.aget_state(config)
        values = dict(snapshot.values)
        if interview.status == "complete" and values.get("current_turn", {}).get("kind") == "closing":
            return turn_response(interview, values)
        if interview.status not in {"active", "complete"}:
            raise HTTPException(status_code=409, detail="SESSION_NOT_ACTIVE")
        closing_id = uuid5(interview.id, "closing")
        closing_text = CLOSING[interview.language]
        if interview.status == "complete":
            saved_closing = await db.scalar(
                select(InterviewQuestion)
                .where(
                    InterviewQuestion.session_id == interview.id,
                    InterviewQuestion.question_type == "closing",
                )
                .order_by(InterviewQuestion.sequence_no.desc())
                .limit(1)
            )
            if saved_closing is not None:
                closing_id = saved_closing.id
                closing_text = saved_closing.prompt
        closing = InterviewerTurn(
            turn_id=str(closing_id),
            question_id=str(closing_id),
            kind="closing",
            text=closing_text,
            language=interview.language,
        )
        values.update(current_turn=closing.model_dump(), status="complete")
        if interview.status == "complete":
            return turn_response(interview, values)
        interview.status = "complete"
        interview.finished_at = datetime.now(timezone.utc)
        await persist_turn(db, interview, values)
        keep_history = await history_retention_granted(db, await db.get(User, user_id))
        if keep_history and background is not None:
            background.add_task(build_report, interview.id)
        if not keep_history:
            await purge_session_content(db, interview)
        return turn_response(interview, values)


async def purge_session_content(db: AsyncSession, interview: InterviewSession) -> None:
    """No history retention: drop answers, evaluations and checkpoints at completion."""
    await db.execute(delete(AnswerEvent).where(AnswerEvent.session_id == interview.id))
    await db.execute(delete(InterviewQuestion).where(InterviewQuestion.session_id == interview.id))
    await delete_thread_checkpoints(db, [str(interview.thread_id)])


async def advance_interview(
    db: AsyncSession,
    graph,
    interview: InterviewSession,
    payload: AnswerRequest,
    usage_sink: UsageSink | None = None,
) -> TurnResponse:
    config = graph_config(interview)
    snapshot = await graph.aget_state(config)
    values = snapshot.values
    current = values.get("current_turn") or {}
    if current.get("question_id") != str(payload.question_id):
        raise HTTPException(status_code=409, detail="QUESTION_NOT_CURRENT")
    old_usage = len(values.get("usage", []))
    result = await graph.ainvoke(
        Command(
            resume={
                "event_id": str(payload.event_id),
                "transcript_raw": payload.transcript_raw,
                "transcript_confirmed": payload.transcript_confirmed,
                "input_method": payload.input_method,
            }
        ),
        config,
        context=InterviewRunContext(usage_sink=usage_sink),
    )
    response = turn_response(interview, result)
    await persist_turn(
        db,
        interview,
        result,
        parent_id=payload.question_id if response.turn.kind == "follow_up" else None,
    )
    db.add(
        AnswerEvent(
            session_id=interview.id,
            question_id=payload.question_id,
            event_key=payload.event_id,
            transcript_raw=payload.transcript_raw,
            transcript_confirmed=payload.transcript_confirmed,
            input_method=payload.input_method,
            started_at=payload.started_at,
            completed_at=payload.completed_at,
            response_json=response.model_dump(mode="json"),
        )
    )
    if response.status == "complete":
        interview.status = "complete"
        interview.finished_at = datetime.now(timezone.utc)
    for usage in result.get("usage", [])[old_usage:]:
        logger.info(
            "llm_usage interview_id=%s model=%s latency_ms=%s input_tokens=%s output_tokens=%s retries=%s",
            interview.id,
            usage.get("model"),
            usage.get("latency_ms"),
            usage.get("input_tokens"),
            usage.get("output_tokens"),
            usage.get("retry_count"),
        )
    return response
