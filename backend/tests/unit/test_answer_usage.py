import asyncio
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from fastapi import BackgroundTasks
from langgraph.checkpoint.memory import InMemorySaver

from app.core.config import get_settings
from app.schemas.interview import AnswerRequest
from app.services import interview_runtime, llm, usage
from app.workflows import interview_graph
from app.workflows.state import Plan


@pytest.mark.parametrize("failure", ["none", "provider", "usage"])
def test_answer_usage_waits_for_the_interview_transaction(monkeypatch, caplog, failure):
    interview = SimpleNamespace(
        id=uuid4(),
        thread_id=uuid4(),
        user_id=uuid4(),
        status="active",
        started_at=datetime.now(timezone.utc),
        duration_limit_seconds=1800,
        max_questions=2,
    )
    plan = Plan(
        questions=[
            {"id": "q1", "topic": "planning", "prompt": "How do you plan a project?", "type": "technical"},
            {"id": "q2", "topic": "review", "prompt": "How do you review your work?", "type": "technical"},
        ]
    )
    response = SimpleNamespace(
        choices=[
            SimpleNamespace(
                finish_reason="stop", message=SimpleNamespace(content='{"action":"next_question"}')
            )
        ],
        usage=SimpleNamespace(prompt_tokens=12, completion_tokens=4),
    )
    provider = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(return_value=response))),
        close=AsyncMock(),
    )
    if failure == "provider":
        provider.chat.completions.create.side_effect = RuntimeError("synthetic provider failure")
    monkeypatch.setattr(llm, "AsyncOpenAI", lambda **kwargs: provider)
    monkeypatch.setattr(get_settings(), "deepseek_api_key", "test-key")
    monkeypatch.setattr(interview_graph, "plan_questions", AsyncMock(return_value=plan))
    monkeypatch.setattr(interview_runtime, "owned_interview", AsyncMock(return_value=interview))
    monkeypatch.setattr(interview_runtime, "evaluate_answer", AsyncMock())

    transaction_outcome = None
    writes = []

    @asynccontextmanager
    async def begin():
        nonlocal transaction_outcome
        transaction_outcome = "open"
        try:
            yield
        except Exception:
            transaction_outcome = "rolled_back"
            raise
        else:
            transaction_outcome = "committed"

    async def write_usage(rows):
        writes.append((transaction_outcome, tuple(rows)))
        if failure == "usage":
            await asyncio.Event().wait()

    monkeypatch.setattr(usage, "_write_usage_records", write_usage)
    monkeypatch.setattr(usage, "DEFERRED_USAGE_TIMEOUT_SECONDS", 0.02)
    caplog.set_level(logging.WARNING, logger="interviewai.usage")

    async def run():
        graph = interview_graph.build_graph(InMemorySaver())
        state = await graph.ainvoke(
            {
                "interview_id": str(interview.id),
                "user_id": str(interview.user_id),
                "language": "en",
                "interview_type": "technical",
                "difficulty": "intermediate",
                "max_questions": 2,
                "max_follow_ups": 1,
                "question_index": 0,
                "follow_up_count": 0,
            },
            interview_runtime.graph_config(interview),
        )
        db = SimpleNamespace(
            begin=begin,
            scalar=AsyncMock(side_effect=[None, 0, 1, uuid4()]),
            get=AsyncMock(return_value=None),
            add=lambda record: None,
        )
        payload = AnswerRequest(
            event_id=uuid4(),
            question_id=state["current_turn"]["question_id"],
            transcript_raw="",
            transcript_confirmed="I plan milestones and review delivery risks.",
            input_method="typed",
        )
        background = BackgroundTasks()
        submission = interview_runtime.submit_answer(
            db, graph, interview.id, interview.user_id, payload, background
        )
        if failure == "provider":
            with pytest.raises(llm.LLMError, match="DeepSeek request failed"):
                await submission
            assert not background.tasks
        else:
            result = await submission
            assert result.status == "active"
            assert result.turn.question_id != str(payload.question_id)
            assert transaction_outcome == "committed"
            assert not writes
            await asyncio.wait_for(background(), timeout=1)

    asyncio.run(run())
    assert len(writes) == 1
    outcome, records = writes[0]
    assert outcome == ("rolled_back" if failure == "provider" else "committed")
    assert len(records) == 1
    record = records[0]
    assert record.session_id == interview.id
    assert record.task == "decide"
    assert record.status == ("failed" if failure == "provider" else "ok")
    assert record.input_tokens == (None if failure == "provider" else 12)
    assert ("deferred_usage_failed" in caplog.text) == (failure == "usage")
