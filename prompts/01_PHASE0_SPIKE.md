# 01: Phase 0, Technical Risk Spike

Goal: prove one loop works: **browser speech → confirmed answer → FastAPI → LangGraph + DeepSeek decision → next spoken question**, in English and French.

This is throwaway-quality code in a `spike/` folder, but it must be clean enough to reuse the pieces. Do not build authentication, CV handling, dashboards or any other language here.

Design references: `docs/VOICE_AND_LANGGRAPH.md`, `docs/ARCHITECTURE.md` §4-§8, `docs/LLM_AND_COST.md` §3.

Run the tasks in order, one session each. Use `08_RUNTIME_LLM_PROMPTS.md` §4 (decision prompt) for task 0.2.

---

## Task 0.1: DeepSeek client with validated JSON

```text
TASK 0.1: LLMProvider with DeepSeek and validated JSON output
READ ONLY: docs/LLM_AND_COST.md §3, docs/TECH_STACK.md §5
GOAL: A small backend module that calls DeepSeek and returns a validated Pydantic object.
IN SCOPE:
- spike/backend/llm.py: LLMProvider protocol + DeepSeekProvider using the openai client with base_url from env.
- One method: complete_json(system, user, schema: type[BaseModel], max_tokens) -> BaseModel.
- Bounded retry (max 2) on empty content, invalid JSON, or schema validation failure.
- Returns token usage (input, output) with every result.
- Config via pydantic-settings: DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, LLM_MODEL_FAST, timeouts.
OUT OF SCOPE: streaming, tool calling, other providers, caching, reasoning mode.
CONSTRAINTS:
- Request JSON mode; the prompt must contain the word "json" and an example shape.
- Always set max_tokens and a timeout. Never log prompts or keys.
- Model name comes from config only.
DONE WHEN:
- Unit tests with a fake client cover: success, empty content then success, invalid JSON then success, three failures raise a typed LLMError.
- One smoke test marked @pytest.mark.live is skipped unless DEEPSEEK_API_KEY is set.
- Token usage is returned and tested.
```

## Task 0.2: Minimal LangGraph with interrupt and resume

```text
TASK 0.2: Tiny interview graph
READ ONLY: docs/VOICE_AND_LANGGRAPH.md §6-§10, spike/backend/llm.py, prompts/08_RUNTIME_LLM_PROMPTS.md §4
GOAL: A LangGraph graph that asks a question, pauses for the candidate answer, calls DeepSeek once to decide, and returns an InterviewerTurn.
IN SCOPE:
- spike/backend/graph.py: state TypedDict, nodes: prepare_question, wait_for_answer (interrupt), decide.
- InterviewerTurn Pydantic model exactly as in docs/VOICE_AND_LANGGRAPH.md §6.
- Decision output schema from prompts/08 §4 and routing by CODE: follow_up allowed only below max_follow_ups, end when question_index reaches max_questions.
- A follow-up is one concise question about one point (at most 24 words); do not bundle asks or assume unstated context.
- A fixed list of 3 predefined questions for the spike.
- In-memory checkpointer for this task only.
OUT OF SCOPE: plan generation, evaluation, report, Postgres, FastAPI wiring.
CONSTRAINTS:
- interrupt() and Command(resume=...) with a stable thread_id. Nodes before the interrupt must be safe to re-run.
- Verify the exact LangGraph API of the installed version before writing code; do not rely on memory.
- The graph returns a turn; it does not send anything anywhere.
DONE WHEN:
- A test with a fake LLMProvider runs 3 turns, resumes on the same thread_id, and ends with kind="closing".
- A test proves follow-ups are capped and the question count cannot be exceeded even if the fake model always says follow_up.
```

## Task 0.3: API with idempotency and latency stamps

```text
TASK 0.3: Start and answer endpoints
READ ONLY: docs/API_DESIGN.md §4-§7, docs/ARCHITECTURE.md §5-§8, spike/backend/graph.py
GOAL: Two endpoints that drive the graph: POST /interviews/{id}/start and POST /interviews/{id}/answers.
IN SCOPE:
- FastAPI app in spike/backend/main.py with Pydantic request/response models matching docs/API_DESIGN.md §6-§7 (spike subset).
- Idempotency by event_id: the same event_id returns the stored response and does not resume the graph again.
- Per-answer latency stamps: answer_submitted_at, graph_started_at, llm_decision_completed_at, turn_returned_at (log ids and durations only).
- Consistent error format from docs/API_DESIGN.md §1.
OUT OF SCOPE: auth, database tables, background evaluation, rate limits.
CONSTRAINTS:
- Idempotency store may be an in-memory dict for this task; mark it clearly as spike-only.
- CORS limited to FRONTEND_URL.
DONE WHEN:
- API tests: happy path for 3 turns, duplicate event_id does not advance, unknown question_id is rejected, wrong interview id returns the error format.
- The DeepSeek key never appears in any response or log line (test with log capture).
```

## Task 0.4: Browser page

```text
TASK 0.4: Minimal browser interview page
READ ONLY: docs/VOICE_AND_LANGGRAPH.md §3-§5, docs/API_DESIGN.md §6-§7
GOAL: One Next.js page that runs the whole loop against the spike API.
IN SCOPE:
- SpeechInput and SpeechOutput interfaces and their browser Web Speech API implementations (frontend/services/voice/).
- Capability check: recognition available and a voice exists for the chosen language (en or fr); otherwise typed fallback.
- Flow: speak question -> listen -> show editable transcript -> "Done" button -> POST answer -> speak next turn.
- Stop recognition while the interviewer is speaking. Restart recognition if it ends on silence before Done.
- Send transcript_raw and transcript_confirmed, input_method, a client-generated event_id.
OUT OF SCOPE: styling beyond usable, authentication, history, reports.
CONSTRAINTS:
- Strict TypeScript, no UI library, no state library: React state/reducer only.
- One small reducer for the states: idle, speaking, listening, reviewing, submitting, error.
DONE WHEN:
- Component test for the reducer transitions.
- Manual checklist (write it in the report): Chrome and Edge run 3 turns in EN and FR; another browser shows the typed fallback.
```

## Task 0.5: Measure and decide

```text
TASK 0.5: Postgres checkpoint check and spike report
READ ONLY: docs/VOICE_AND_LANGGRAPH.md §8 and §12, docs/DEVELOPMENT_ROADMAP.md §2, docs/LLM_AND_COST.md §4
GOAL: Replace the in-memory checkpointer with the PostgreSQL one, verify restart behavior, and write the spike report.
IN SCOPE:
- docker-compose.yml with only PostgreSQL.
- PostgreSQL checkpointer wired in the spike graph; a test or script that restarts the backend mid-interview and resumes.
- A tiny script that runs 10 scripted turns and prints: median and max time from answer submission to turn returned, tokens in/out per turn, retry count, failures.
- docs/SPIKE_REPORT.md (max 60 lines): results vs the acceptance criteria in docs/VOICE_AND_LANGGRAPH.md §12, measured token cost vs docs/LLM_AND_COST.md §4, browser findings, go/no-go.
OUT OF SCOPE: fixing browser quality issues, optimizing prompts.
CONSTRAINTS: Report measured numbers only. Mark anything not measured as "not measured".
DONE WHEN: Every acceptance criterion in docs/VOICE_AND_LANGGRAPH.md §12 is marked pass, fail or not measured, with evidence.
```

## Exit gate

Do not start Phase 1 until `docs/SPIKE_REPORT.md` says **go** and a human has read it. If latency is high, the first lever is a shorter decision prompt and a smaller `max_tokens`, not a new architecture.
