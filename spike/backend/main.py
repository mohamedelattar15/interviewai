import logging
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from time import perf_counter
from typing import Literal
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from langgraph.types import Command
from pydantic import BaseModel, Field
from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from .graph import InterviewType, InterviewerTurn, Language, QUESTION_BANK, build_graph
from .llm import LLMError
from .settings import get_settings

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger("interviewai.spike")
settings = get_settings()
answer_lock = asyncio.Lock()


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with AsyncPostgresSaver.from_conn_string(settings.database_url) as checkpointer:
        await checkpointer.setup()
        async with await AsyncConnection.connect(
            settings.database_url, row_factory=dict_row
        ) as connection:
            await connection.execute(
                """
                CREATE TABLE IF NOT EXISTS spike_interviews (
                    id UUID PRIMARY KEY,
                    language TEXT NOT NULL,
                    interview_type TEXT NOT NULL,
                    difficulty TEXT NOT NULL,
                    max_questions INTEGER NOT NULL,
                    questions JSONB NOT NULL,
                    status TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL,
                    started_at TIMESTAMPTZ
                )
                """
            )
            await connection.execute(
                """
                CREATE TABLE IF NOT EXISTS spike_answer_events (
                    interview_id UUID NOT NULL REFERENCES spike_interviews(id) ON DELETE CASCADE,
                    event_id UUID NOT NULL,
                    response_json JSONB NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    PRIMARY KEY (interview_id, event_id)
                )
                """
            )
        app.state.graph = build_graph(checkpointer)
        app.state.db_ready = True
        yield
        app.state.db_ready = False


app = FastAPI(title="InterviewAI Phase 0 Spike", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class CreateInterviewRequest(BaseModel):
    language: Language = "en"
    interview_type: InterviewType = "technical"
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    max_questions: int = Field(default=3, ge=1, le=3)


class AnswerRequest(BaseModel):
    event_id: UUID
    question_id: UUID
    transcript_raw: str = Field(max_length=5000)
    transcript_confirmed: str = Field(min_length=1, max_length=5000)
    input_method: Literal["speech", "typed"]
    started_at: datetime | None = None
    completed_at: datetime | None = None


class Progress(BaseModel):
    question_index: int
    max_questions: int


class TurnResponse(BaseModel):
    interview_id: UUID
    status: Literal["active", "complete"]
    turn: InterviewerTurn
    progress: Progress


class CreateInterviewResponse(BaseModel):
    id: UUID
    status: Literal["created"]
    language: Language
    interview_type: InterviewType
    difficulty: str
    max_questions: int
    created_at: datetime


def api_error(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "request_id": str(uuid4())}},
    )


@app.exception_handler(LLMError)
async def handle_llm_error(_: Request, exc: LLMError) -> JSONResponse:
    logger.warning("llm_failure category=%s", str(exc))
    return api_error(503, "LLM_UNAVAILABLE", "The interviewer is temporarily unavailable. Please retry.")


@app.exception_handler(HTTPException)
async def handle_http_error(_: Request, exc: HTTPException) -> JSONResponse:
    return api_error(exc.status_code, str(exc.detail), str(exc.detail).replace("_", " ").capitalize())


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_: Request, __: RequestValidationError) -> JSONResponse:
    return api_error(422, "INVALID_REQUEST", "The request did not match the expected format.")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ready")
async def ready(request: Request) -> dict[str, str]:
    if not getattr(request.app.state, "db_ready", False):
        raise HTTPException(status_code=503, detail="DATABASE_NOT_READY")
    try:
        async with await AsyncConnection.connect(settings.database_url) as connection:
            await connection.execute("SELECT 1")
    except Exception as exc:
        logger.warning("database_readiness_failed")
        raise HTTPException(status_code=503, detail="DATABASE_NOT_READY") from exc
    return {"status": "ready"}


@app.post("/api/v1/interviews", response_model=CreateInterviewResponse)
async def create_interview(payload: CreateInterviewRequest) -> CreateInterviewResponse:
    interview_id = uuid4()
    created_at = datetime.now(timezone.utc)
    questions = QUESTION_BANK[payload.language][: payload.max_questions]
    async with await AsyncConnection.connect(settings.database_url) as connection:
        await connection.execute(
            """
            INSERT INTO spike_interviews
                (id, language, interview_type, difficulty, max_questions, questions, status, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, 'created', %s)
            """,
            (interview_id, payload.language, payload.interview_type, payload.difficulty,
             payload.max_questions, Jsonb(questions), created_at),
        )
    return CreateInterviewResponse(
        id=interview_id,
        status="created",
        language=payload.language,
        interview_type=payload.interview_type,
        difficulty=payload.difficulty,
        max_questions=payload.max_questions,
        created_at=created_at,
    )


async def _session_or_404(interview_id: UUID) -> dict:
    async with await AsyncConnection.connect(settings.database_url, row_factory=dict_row) as connection:
        cursor = await connection.execute(
            "SELECT * FROM spike_interviews WHERE id = %s", (interview_id,)
        )
        session = await cursor.fetchone()
    if session is None:
        raise HTTPException(status_code=404, detail="SESSION_NOT_FOUND")
    return dict(session)


def _turn_response(interview_id: UUID, session: dict, values: dict) -> TurnResponse:
    turn = InterviewerTurn.model_validate(values["current_turn"])
    question_index = min(values.get("question_index", 0) + 1, session["max_questions"])
    return TurnResponse(
        interview_id=interview_id,
        status=values.get("status", "active"),
        turn=turn,
        progress=Progress(question_index=question_index, max_questions=session["max_questions"]),
    )


@app.post("/api/v1/interviews/{interview_id}/start", response_model=TurnResponse)
async def start_interview(interview_id: UUID, request: Request) -> TurnResponse:
    session = await _session_or_404(interview_id)
    config = {"configurable": {"thread_id": str(interview_id)}}
    if session["status"] == "created":
        result = await request.app.state.graph.ainvoke(
            {
                "interview_id": str(interview_id),
                "language": session["language"],
                "interview_type": session["interview_type"],
                "difficulty": session["difficulty"],
                "questions": session["questions"],
                "question_index": 0,
                "max_follow_ups": 2,
                "follow_up_count": 0,
                "progress_summary": "",
                "usage": [],
            },
            config,
        )
        async with await AsyncConnection.connect(settings.database_url) as connection:
            await connection.execute(
                "UPDATE spike_interviews SET status = 'active', started_at = %s WHERE id = %s",
                (datetime.now(timezone.utc), interview_id),
            )
        values = result
    else:
        values = await request.app.state.graph.aget_state(config)
        values = values.values
    return _turn_response(interview_id, session, values)


@app.post("/api/v1/interviews/{interview_id}/answers", response_model=TurnResponse)
async def submit_answer(interview_id: UUID, payload: AnswerRequest, request: Request) -> TurnResponse:
    async with answer_lock:
        return await _submit_answer_once(interview_id, payload, request)


async def _submit_answer_once(interview_id: UUID, payload: AnswerRequest, request: Request) -> TurnResponse:
    session = await _session_or_404(interview_id)
    async with await AsyncConnection.connect(settings.database_url, row_factory=dict_row) as connection:
        cursor = await connection.execute(
            "SELECT response_json FROM spike_answer_events WHERE interview_id = %s AND event_id = %s",
            (interview_id, payload.event_id),
        )
        stored_event = await cursor.fetchone()
    if stored_event is not None:
        return TurnResponse.model_validate(stored_event["response_json"])
    if session["status"] != "active":
        raise HTTPException(status_code=409, detail="SESSION_NOT_ACTIVE")

    config = {"configurable": {"thread_id": str(interview_id)}}
    graph = request.app.state.graph
    snapshot = await graph.aget_state(config)
    previous_usage_count = len(snapshot.values.get("usage", []))
    current_turn = snapshot.values.get("current_turn")
    if not current_turn or current_turn.get("question_id") != str(payload.question_id):
        raise HTTPException(status_code=409, detail="QUESTION_NOT_CURRENT")

    started = perf_counter()
    result = await graph.ainvoke(
        Command(
            resume={
                "event_id": str(payload.event_id),
                "transcript_raw": payload.transcript_raw,
                "transcript_confirmed": payload.transcript_confirmed.strip(),
                "input_method": payload.input_method,
            }
        ),
        config,
    )
    elapsed_ms = round((perf_counter() - started) * 1000)
    response = _turn_response(interview_id, session, result)
    async with await AsyncConnection.connect(settings.database_url) as connection:
        if response.status == "complete":
            await connection.execute(
                "UPDATE spike_interviews SET status = 'complete' WHERE id = %s", (interview_id,)
            )
        await connection.execute(
            "INSERT INTO spike_answer_events (interview_id, event_id, response_json) VALUES (%s, %s, %s)",
            (interview_id, payload.event_id, Jsonb(response.model_dump(mode="json"))),
        )
    logger.info(
        "answer_processed interview_id=%s event_id=%s latency_ms=%s status=%s",
        interview_id,
        payload.event_id,
        elapsed_ms,
        response.status,
    )
    for usage in result.get("usage", [])[previous_usage_count:]:
        logger.info(
            "llm_metrics interview_id=%s model=%s latency_ms=%s input_tokens=%s output_tokens=%s retries=%s",
            interview_id,
            usage.get("model"),
            usage.get("latency_ms"),
            usage.get("input_tokens"),
            usage.get("output_tokens"),
            usage.get("retry_count"),
        )
    return response
