import asyncio

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

from app.services.llm import TokenUsage
from app.workflows import interview_graph
from app.workflows.prompts import MissingPromptVariable, build_prompt
from app.workflows.state import Plan


def plan_of(count: int) -> Plan:
    return Plan(
        questions=[
            {"id": f"q{i}", "topic": f"t{i}", "prompt": f"Question {i}?", "type": "technical"}
            for i in range(1, count + 1)
        ]
    )


def start_state(max_questions: int = 3) -> dict:
    return {
        "interview_id": "i1",
        "language": "fr",
        "interview_type": "technical",
        "difficulty": "intermediate",
        "question_index": 0,
        "max_questions": max_questions,
        "max_follow_ups": 1,
        "follow_up_count": 0,
        "progress_summary": "",
        "usage": [],
    }


def run(coro):
    return asyncio.run(coro)


def test_prompt_builder_wraps_data_and_fails_on_missing_variable() -> None:
    prompt = build_prompt(
        "plan_user",
        language="fr",
        candidate_summary="CV",
        job_summary="Poste",
        already_asked="none",
    )
    assert "<data>CV</data>" in prompt
    assert (
        "json"
        in build_prompt(
            "plan_system",
            max_questions=3,
            interview_type="technical",
            difficulty="intermediate",
            language="fr",
            candidate_summary="CV",
            job_summary="Poste",
        ).lower()
    )
    try:
        build_prompt("decide_user", language="fr")
    except MissingPromptVariable as exc:
        assert exc.args[0] == "candidate_answer"
    else:
        raise AssertionError("missing variables must raise")


def test_plan_is_truncated_and_deduplicated(monkeypatch) -> None:
    async def fake(system_prompt, user_prompt, schema, max_tokens, context=None):
        return schema(questions=plan_of(5).questions[:2] + plan_of(5).questions[:1]), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake)
    values = run(
        interview_graph.build_graph(InMemorySaver()).ainvoke(
            start_state(2), {"configurable": {"thread_id": "a"}}
        )
    )
    assert len(values["interview_plan"]) == 2
    assert values["interview_plan"][0]["topic"] != values["interview_plan"][1]["topic"]


def test_short_plan_is_padded_without_exceeding_max_questions(monkeypatch) -> None:
    async def fake(system_prompt, user_prompt, schema, max_tokens, context=None):
        return schema(questions=plan_of(1).questions), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake)
    values = run(
        interview_graph.build_graph(InMemorySaver()).ainvoke(
            start_state(3), {"configurable": {"thread_id": "b"}}
        )
    )
    assert len(values["interview_plan"]) == 3


def test_follow_up_forever_is_capped_and_session_ends(monkeypatch) -> None:
    async def fake(system_prompt, user_prompt, schema, max_tokens, context=None):
        if schema is Plan:
            return plan_of(2), TokenUsage()
        return schema(action="follow_up", text="Pouvez-vous donner un exemple ?"), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake)
    graph = interview_graph.build_graph(InMemorySaver())
    config = {"configurable": {"thread_id": "c"}}
    run(graph.ainvoke(start_state(2), config))
    kinds: list[str] = []
    for step in range(6):
        values = run(
            graph.ainvoke(
                Command(resume={"event_id": f"e{step}", "transcript_confirmed": "Réponse."}), config
            )
        )
        kinds.append(values["current_turn"]["kind"])
        if values["status"] == "complete":
            break
    # One follow-up per planned question is the configured cap.
    assert kinds.count("follow_up") == 1
    assert kinds[-1] == "closing"
    assert values["status"] == "complete"


def test_resume_continues_on_the_same_thread(monkeypatch) -> None:
    async def fake(system_prompt, user_prompt, schema, max_tokens, context=None):
        if schema is Plan:
            return plan_of(2), TokenUsage()
        return schema(action="next_question"), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake)
    graph = interview_graph.build_graph(InMemorySaver())
    config = {"configurable": {"thread_id": "d"}}
    run(graph.ainvoke(start_state(2), config))
    first = run(graph.ainvoke(Command(resume={"event_id": "e1", "transcript_confirmed": "Un."}), config))
    assert first["question_index"] == 1
    state = run(graph.aget_state(config))
    assert state.values["question_index"] == 1
    assert state.next == ("wait_for_answer",)


def test_fallback_questions_match_the_interview_type(monkeypatch) -> None:
    async def fake(system_prompt, user_prompt, schema, max_tokens, context=None):
        return schema(questions=plan_of(1).questions), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake)
    state = {**start_state(3), "interview_type": "behavioral"}
    graph = interview_graph.build_graph(InMemorySaver())
    values = run(graph.ainvoke(state, {"configurable": {"thread_id": "type-bank"}}))
    prompts = [question["prompt"] for question in values["interview_plan"]]
    assert len(prompts) == 3
    assert any("conflit" in prompt for prompt in prompts)
    assert not any("compromis technique" in prompt for prompt in prompts)


def test_every_supported_language_has_a_full_fallback_bank() -> None:
    for language in ("en", "fr", "es", "ar"):
        for interview_type in ("technical", "hr", "behavioral"):
            questions = interview_graph.QUESTION_BANK[language][interview_type]
            assert len(questions) >= 8, (language, interview_type)
            assert len(set(questions)) == len(questions)


def test_plan_prompt_receives_profile_offer_and_previous_questions(monkeypatch) -> None:
    captured: dict[str, str] = {}

    async def fake(system_prompt, user_prompt, schema, max_tokens, context=None):
        captured["system"] = system_prompt
        captured["user"] = user_prompt
        return schema(questions=plan_of(2).questions), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake)
    state = {
        **start_state(2),
        "candidate_profile_snapshot": "Developpeuse Python, projet recettes",
        "job_description_snapshot": "Stage IA, LangGraph",
        "already_asked": "- Question d\u00e9j\u00e0 pos\u00e9e ?",
    }
    graph = interview_graph.build_graph(InMemorySaver())
    run(graph.ainvoke(state, {"configurable": {"thread_id": "prompt-check"}}))
    assert "Developpeuse Python" in captured["user"]
    assert "Stage IA" in captured["user"]
    assert "Question d\u00e9j\u00e0 pos\u00e9e" in captured["user"]
    assert "already_asked" in captured["system"]


def test_follow_up_prompt_includes_expected_concepts(monkeypatch) -> None:
    captured: dict[str, str] = {}

    async def fake(system_prompt, user_prompt, schema, max_tokens, context=None):
        if schema is Plan:
            question = (
                plan_of(2).questions[0].model_copy(update={"expected_concepts": ["idempotence", "retry"]})
            )
            return Plan(questions=[question]), TokenUsage()
        captured["user"] = user_prompt
        return schema(action="follow_up", text="Pouvez-vous citer un exemple ?"), TokenUsage()

    monkeypatch.setattr(interview_graph, "complete_json", fake)
    graph = interview_graph.build_graph(InMemorySaver())
    config = {"configurable": {"thread_id": "concept-check"}}
    run(graph.ainvoke(start_state(2), config))
    run(
        graph.ainvoke(Command(resume={"event_id": "e1", "transcript_confirmed": "Une r\u00e9ponse."}), config)
    )
    assert "idempotence" in captured["user"]
