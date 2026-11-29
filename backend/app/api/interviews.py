import logging
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Body, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import current_active_user
from app.core.config import get_settings
from app.core.rate_limit import check
from app.db.session import get_fresh_async_session
from app.models import User
from app.schemas.interview import (
    AnswerRequest,
    CreateInterviewRequest,
    CreateInterviewResponse,
    EvaluationSummary,
    InterviewDetail,
    InterviewSummary,
    ReportResponse,
    StartInterviewRequest,
    TurnResponse,
)
from app.services.deletion import delete_interview
from app.services.interview_records import (
    interview_detail,
    list_interviews,
    session_evaluations,
    session_report,
)
from app.services.interview_runtime import (
    create_interview,
    end_interview,
    start_interview,
    submit_answer,
)

router = APIRouter(prefix="/interviews", tags=["interviews"])


@router.get("", response_model=list[InterviewSummary])
async def list_owned(
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> list[InterviewSummary]:
    return await list_interviews(db, user.id)


@router.get("/{interview_id}", response_model=InterviewDetail)
async def detail(
    interview_id: UUID,
    request: Request,
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> InterviewDetail:
    return await interview_detail(db, interview_id, user.id, request.app.state.graph)


@router.post("", response_model=CreateInterviewResponse)
async def create(
    payload: CreateInterviewRequest,
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> CreateInterviewResponse:
    check(f"session:{user.id}", get_settings().session_rate_limit_per_minute)
    return await create_interview(db, user, payload)


@router.post("/{interview_id}/start", response_model=TurnResponse)
async def start(
    interview_id: UUID,
    request: Request,
    payload: StartInterviewRequest | None = Body(default=None),
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> TurnResponse:
    logging.getLogger("interviewai.interviews").info("interview_start interview_id=%s", interview_id)
    job_id = payload.job_description_id if payload else None
    try:
        return await start_interview(db, request.app.state.graph, interview_id, user.id, job_id)
    finally:
        logging.getLogger("interviewai.interviews").info("interview_start_done interview_id=%s", interview_id)


@router.post("/{interview_id}/answers", response_model=TurnResponse)
async def answer(
    interview_id: UUID,
    payload: AnswerRequest,
    request: Request,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> TurnResponse:
    return await submit_answer(db, request.app.state.graph, interview_id, user.id, payload, background)


@router.post("/{interview_id}/end", response_model=TurnResponse)
async def end(
    interview_id: UUID,
    request: Request,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> TurnResponse:
    return await end_interview(db, request.app.state.graph, interview_id, user.id, background)


@router.get("/{interview_id}/report", response_model=ReportResponse)
async def report(
    interview_id: UUID,
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> ReportResponse:
    return await session_report(db, interview_id, user.id)


@router.get("/{interview_id}/evaluations", response_model=list[EvaluationSummary])
async def evaluations(
    interview_id: UUID,
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> list[EvaluationSummary]:
    return await session_evaluations(db, interview_id, user.id)


@router.delete("/{interview_id}", status_code=204)
async def remove_interview(
    interview_id: UUID,
    db: AsyncSession = Depends(get_fresh_async_session),
    user: User = Depends(current_active_user),
) -> Response:
    await delete_interview(db, interview_id, user.id)
    return Response(status_code=204)
