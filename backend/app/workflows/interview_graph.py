import json
from dataclasses import dataclass
from pathlib import Path
from time import perf_counter
from uuid import UUID, uuid4

from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph import END, START, StateGraph
from langgraph.runtime import Runtime
from langgraph.types import interrupt

from app.core.config import get_settings
from app.services.llm import UsageContext, complete_json
from app.services.usage import UsageSink
from app.workflows.prompts import build_prompt
from app.workflows.state import DecisionOutput, InterviewerTurn, InterviewState, Plan

PROMPT_VERSION = "plan-decide-v1"

QUESTION_BANK: dict[str, dict[str, list[str]]] = json.loads(
    (Path(__file__).resolve().parents[3] / "shared" / "interview_questions.json").read_text(encoding="utf-8")
)

CLOSING = {
    "en": "That concludes the practice interview. Thank you.",
    "fr": "L'entretien d'entraînement est terminé. Merci.",
}


@dataclass(frozen=True)
class InterviewRunContext:
    usage_sink: UsageSink | None = None


def usage_context(state: InterviewState, task: str, usage_sink: UsageSink | None = None) -> UsageContext:
    try:
        session_id = UUID(state.get("interview_id", ""))
    except ValueError:
        session_id = None
    try:
        user_id = UUID(state.get("user_id", ""))
    except ValueError:
        user_id = None
    return UsageContext(
        task=task,
        prompt_version=PROMPT_VERSION,
        user_id=user_id,
        session_id=session_id,
        language=state.get("language"),
        usage_sink=usage_sink,
    )


def usage_record(usage, started: float) -> dict:
    record = usage.model_dump()
    record.update(latency_ms=round((perf_counter() - started) * 1000), model=get_settings().llm_model_fast)
    return record


async def plan_questions(state: InterviewState) -> Plan:
    started = perf_counter()
    variables = {
        "max_questions": state["max_questions"],
        "interview_type": state["interview_type"],
        "difficulty": state["difficulty"],
        "language": state["language"],
        "candidate_summary": state.get("candidate_profile_snapshot") or "No profile provided.",
        "job_summary": state.get("job_description_snapshot") or "No job description provided.",
        "already_asked": state.get("already_asked") or "none",
    }
    plan, usage = await complete_json(
        build_prompt("plan_system", **variables),
        build_prompt("plan_user", **variables),
        Plan,
        1800,
        usage_context(state, "plan"),
    )
    unique: list = []
    topics: set[str] = set()
    for question in plan.questions:
        key = question.topic.strip().lower()
        if key in topics:
            continue
        topics.add(key)
        unique.append(question.model_dump())
    if len(unique) < state["max_questions"]:
        bank = QUESTION_BANK[state["language"]]
        for text in bank.get(state["interview_type"], bank["technical"]):
            if len(unique) >= state["max_questions"]:
                break
            unique.append(
                {
                    "id": f"fallback-{len(unique) + 1}",
                    "topic": text[:60],
                    "prompt": text,
                    "type": state["interview_type"],
                    "expected_concepts": [],
                }
            )
    state.setdefault("usage", []).append(usage_record(usage, started))
    return Plan(questions=unique[: state["max_questions"]])


def build_graph(checkpointer: BaseCheckpointSaver):
    """Build the interview graph with run-scoped usage collection."""

    async def plan_interview(state: InterviewState) -> dict:
        plan = await plan_questions(state)
        return {
            "interview_plan": [question.model_dump() for question in plan.questions],
            "usage": state.get("usage", []),
        }

    def prepare_turn(state: InterviewState) -> dict:
        planned = state["interview_plan"][state["question_index"]]
        turn = InterviewerTurn(
            turn_id=str(uuid4()),
            question_id=str(uuid4()),
            kind="opening" if state["question_index"] == 0 else "question",
            text=planned["prompt"],
            language=state["language"],
        )
        return {
            "current_question_id": turn.question_id,
            "current_question": turn.text,
            "current_expected_concepts": planned.get("expected_concepts") or [],
            "current_turn": turn.model_dump(),
            "follow_up_count": 0,
            "status": "active",
            "route": "wait",
        }

    def prepare_follow_up(state: InterviewState) -> dict:
        turn = InterviewerTurn(
            turn_id=str(uuid4()),
            question_id=str(uuid4()),
            kind="follow_up",
            text=state["pending_follow_up"],
            language=state["language"],
        )
        return {
            "current_question_id": turn.question_id,
            "current_turn": turn.model_dump(),
            "follow_up_count": state["follow_up_count"] + 1,
            "route": "wait",
        }

    def wait_for_answer(state: InterviewState) -> dict:
        submission = interrupt(
            {
                "kind": "candidate_answer_required",
                "question_id": state["current_question_id"],
                "question": state["current_turn"]["text"],
            }
        )
        return {
            "candidate_answer": submission["transcript_confirmed"],
            "answer_event_id": submission.get("event_id", ""),
        }

    async def decide(state: InterviewState, runtime: Runtime[InterviewRunContext]) -> dict:
        remaining = len(state["interview_plan"]) - state["question_index"] - 1
        started = perf_counter()
        variables = {
            "language": state["language"],
            "current_question": state["current_turn"]["text"],
            "follow_up_count": state["follow_up_count"],
            "max_follow_ups": state["max_follow_ups"],
            "remaining": remaining,
            "expected_concepts": ", ".join(state.get("current_expected_concepts") or []) or "n/a",
            "progress_summary": state.get("progress_summary") or "No previous answers.",
            "candidate_answer": state["candidate_answer"],
        }
        decision, usage = await complete_json(
            build_prompt("decide_system", **variables),
            build_prompt("decide_user", **variables),
            DecisionOutput,
            150,
            usage_context(state, "decide", runtime.context.usage_sink if runtime.context else None),
        )
        history = state.get("usage", []) + [usage_record(usage, started)]

        if remaining == 0:
            action = "end"
        elif state["follow_up_count"] >= state["max_follow_ups"]:
            action = "next_question"
        elif (
            decision.action == "follow_up"
            and decision.text.strip()
            and len(decision.text.split()) <= 24
            and decision.text.count("?") == 1
        ):
            action = "follow_up"
        else:
            action = "next_question"

        progress = decision.note.strip() or state.get("progress_summary", "")
        if action == "follow_up":
            return {
                "pending_follow_up": decision.text.strip(),
                "progress_summary": progress,
                "route": action,
                "usage": history,
            }
        if action == "next_question":
            return {
                "question_index": state["question_index"] + 1,
                "progress_summary": progress,
                "route": action,
                "usage": history,
            }

        closing = InterviewerTurn(
            turn_id=str(uuid4()),
            question_id=str(uuid4()),
            kind="closing",
            text=CLOSING[state["language"]],
            language=state["language"],
        )
        return {
            "current_turn": closing.model_dump(),
            "status": "complete",
            "route": "finish",
            "usage": history,
        }

    builder = StateGraph(InterviewState, context_schema=InterviewRunContext)
    builder.add_node("plan_interview", plan_interview)
    builder.add_node("prepare_turn", prepare_turn)
    builder.add_node("prepare_follow_up", prepare_follow_up)
    builder.add_node("wait_for_answer", wait_for_answer)
    builder.add_node("decide", decide)
    builder.add_edge(START, "plan_interview")
    builder.add_edge("plan_interview", "prepare_turn")
    builder.add_edge("prepare_turn", "wait_for_answer")
    builder.add_edge("prepare_follow_up", "wait_for_answer")
    builder.add_edge("wait_for_answer", "decide")
    builder.add_conditional_edges(
        "decide",
        lambda state: state["route"],
        {"follow_up": "prepare_follow_up", "next_question": "prepare_turn", "finish": END},
    )
    return builder.compile(checkpointer=checkpointer)
