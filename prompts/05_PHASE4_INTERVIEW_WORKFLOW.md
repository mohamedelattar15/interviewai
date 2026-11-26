# 05: Phase 4, Interview Workflow

Goal: the real LangGraph workflow that plans a bounded interview, pauses for each answer, decides the next turn, and survives restarts.

Design references: `docs/VOICE_AND_LANGGRAPH.md` §6-§10, `docs/ARCHITECTURE.md` §4-§7, `docs/API_DESIGN.md` §4-§7, `docs/DATABASE_DESIGN.md` §7.

Runtime prompts for the plan and the decision are in `08_RUNTIME_LLM_PROMPTS.md` §3-§4.

Keep the graph small: **load context → build plan → prepare question → wait for answer → decide → (follow-up | next question | end → report)**. Evaluation is not in this graph.

---

## Task 4.1: State and contracts

```text
TASK 4.1: Graph state and schemas
READ ONLY: docs/VOICE_AND_LANGGRAPH.md §6 and §10, docs/ARCHITECTURE.md §6
GOAL: Typed state and the Pydantic contracts, no graph logic yet.
IN SCOPE:
- InterviewState (TypedDict) with only the fields listed in docs/VOICE_AND_LANGGRAPH.md §10.
- Pydantic: InterviewerTurn, PlannedQuestion, Plan, DecisionOutput.
- Limits object: max_questions, max_follow_ups_per_question (default 1), duration limit.
OUT OF SCOPE: nodes, LLM calls, endpoints.
CONSTRAINTS: State holds ids and compact summaries, never audio, never the full CV text; candidate profile snapshot is already scrubbed.
DONE WHEN: Schema tests (valid/invalid samples) pass.
```

## Task 4.2: Planning node

```text
TASK 4.2: Build the interview plan
READ ONLY: prompts/08_RUNTIME_LLM_PROMPTS.md §3, backend/app/agents/state.py, backend/app/services/llm/
GOAL: One node that produces a bounded plan from profile summary, job analysis, type, difficulty and language.
IN SCOPE:
- plan node + prompt builder from prompts/08 §3; validate with Plan; persist planned questions in interview_questions with sequence_no.
- Enforce len(plan) == max_questions in code: truncate extras, fail and retry if fewer.
OUT OF SCOPE: follow-ups, evaluation.
CONSTRAINTS: One LLM call. Output language equals the session language. expected_concepts are stored for later evaluation.
DONE WHEN: Mocked tests: exact count enforced, duplicate topics rejected or deduplicated, wrong-language output rejected by the validator rule you define and document.
```

## Task 4.3: Wait-and-decide loop

```text
TASK 4.3: Interrupt, resume, decide
READ ONLY: docs/VOICE_AND_LANGGRAPH.md §5-§7, prompts/08_RUNTIME_LLM_PROMPTS.md §4, backend/app/agents/
GOAL: The core loop: wait_for_answer (interrupt) then decide, returning the next InterviewerTurn.
IN SCOPE:
- wait_for_answer with interrupt(); resume payload carries transcript_confirmed and answer_event_id.
- decide node: one short LLM call; routing in CODE: follow_up only if follow_up_count < max, end if question_index == max_questions, never more than max_questions turns.
- progress_summary kept to a few lines (updated in code from the decision output, not by another LLM call).
OUT OF SCOPE: evaluation, report generation.
CONSTRAINTS:
- decide sees only: current question, confirmed answer, progress summary, counters. Not the full history.
- No reasoning mode; max_tokens small; timeout set; retry bounded.
- Side effects before the interrupt must be idempotent.
DONE WHEN: Tests: full 8-question run with a fake LLM; model returning follow_up forever is capped; invalid output retried; resume on the same thread_id continues from the saved state.
```

## Task 4.4: PostgreSQL checkpointing and public endpoints

```text
TASK 4.4: Persistence and routes
READ ONLY: docs/DATABASE_DESIGN.md §7, docs/API_DESIGN.md §4-§7, docs/ARCHITECTURE.md §5
GOAL: Real endpoints on top of the graph with durable checkpoints.
IN SCOPE:
- PostgreSQL checkpointer; thread_id stored on interview_sessions (unique) and used for every resume.
- POST /interviews, /start, /answers, /end, GET /interviews/{id} as in docs/API_DESIGN.md; /answers is the only resume path.
- Persist the turn returned to the client (so an idempotent retry returns the same turn).
- Set status transitions: created -> active -> completed/expired.
OUT OF SCOPE: background evaluation hook (added in Phase 5), report.
CONSTRAINTS: Routes thin; one InterviewService. Ownership check on every route.
DONE WHEN: Tests: restart simulation (new app instance continues the same interview), duplicate event_key, wrong user, ended session, limits.
```

## Task 4.5: Resilience pass

```text
TASK 4.5: Failure handling
READ ONLY: docs/ARCHITECTURE.md §7, backend/app/services/interview.py
GOAL: Defined behavior for LLM and graph failures.
IN SCOPE: LLMError after retries returns a recoverable error and keeps the last checkpoint; the client can retry the same event_id; timeouts return the standard error format.
OUT OF SCOPE: provider failover.
DONE WHEN: Tests inject LLMError at plan and at decide; after the error, retrying the same event succeeds and the question index advanced exactly once.
```

## Exit gate

The graph resumes with the same thread id, a backend restart does not lose the last durable state, follow-ups and question count are bounded by code, and repeated answer events never advance the graph twice.
