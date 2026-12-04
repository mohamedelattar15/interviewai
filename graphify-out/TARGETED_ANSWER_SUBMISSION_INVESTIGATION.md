# Targeted investigation of answer submission and recovery

**IA Interview · 4 December 2026 · Follow-up to the architecture audit**

## 1. Findings and confidence

| ID | Severity | Evidence | Finding |
| --- | --- | --- | --- |
| AS-01 | **Critical** | **Confirmed at the PostgreSQL lock level in the prior probe.** The route-to-SQL chain is verified in current source. | The answer transaction can wait on its own session lock through the awaited usage INSERT. |
| AS-02 | **High** | **Reproduced with the real graph and runtime, an in-memory checkpointer, and an injected domain-write failure.** PostgreSQL commit failure remains a separate test. | The graph can advance while the answer is absent from the domain store. A retry of the same event then returns `409 QUESTION_NOT_CURRENT`. |
| AS-03 | **High** | **Reproduced in memory** with a stubbed decision failure and a new event for the same question. | A retry with a different event and transcript can succeed while the graph decides using the earlier transcript. The answer row and checkpoint identify different events. |
| AS-04 | **High** | **Reproduced in memory** with two planning calls released in a controlled order and a simulated domain lock. | Concurrent starts can persist one opening question and leave a different question in the latest graph checkpoint. |
| AS-05 | **Medium** | **Reproduced in memory** for retained manual close. Expiry and the purged-checkpoint variant are source-derived. | A later start on a closed interview can return an active turn from the stale checkpoint. |
| AS-06 | **High** | **Confirmed safeguards gap in source.** Cancellation was exercised inside a stubbed decision. Live client-disconnect and commit-timing behavior remain untested. | Submit lacks an application deadline around the graph and usage write. Retry behavior depends on the stage where the request failed. |

The critical result is still the lock conflict. The new result with the greatest integrity impact is AS-03. The HTTP-shaped runtime accepted and staged a synthetic second answer even though the real LangGraph decision node saw the first transcript. Fixing the PostgreSQL lock alone does not make that recovery path safe.

Scope is restricted to the existing answer/start/end boundary, checkpoint state and recovery. The earlier [architecture audit](ARCHITECTURE_REPORT.md) and [PostgreSQL investigation](POSTGRESQL_SUBMISSION_INVESTIGATION.md) remain the baseline.

## 2. Request and transaction sequence

Graphify was queried before any application-source search. A vocabulary-checked follow-up used `interrupt resume checkpoint commit usage`. The graph connected `advance_interview` with `wait_for_answer` through an inferred edge and gave a short path to usage through the background report. The inline sequence below was verified directly from source. It is distinct from the report path.

1. **HTTP and identity.** `POST /api/v1/interviews/{interview_id}/answers` validates `AnswerRequest`, resolves an authenticated or eligible personal-mode user, obtains a fresh domain `AsyncSession`, and awaits `submit_answer`. The auth dependency uses its own session. FastAPI’s default request-scoped cleanup does not end the explicit transaction inside the handler. `backend/app/api/interviews.py:84–93` · `backend/app/schemas/interview.py:33–48` · `backend/app/auth.py:95–108` · `backend/app/db/session.py:12–20`. [FastAPI dependency lifetimes](https://fastapi.tiangolo.com/advanced/advanced-dependencies/)
2. **Domain transaction A.** The runtime opens `db.begin()`, gets the owner-scoped interview with `FOR UPDATE`, and checks the committed `(session_id, event_key)` first. On a match it replays the stored response. On a new event it checks status, answer count and expiry while holding the lock. `backend/app/services/interview_runtime.py:239–271` · `backend/app/services/interview_records.py:20–29` · `backend/app/models/answer_event.py:15–32`.
3. **Checkpoint and decision.** The service reads the latest snapshot for the session’s `thread_id`, validates the current question, and resumes with the UUIDs and transcript. The interrupted node re-enters `wait_for_answer` and records the confirmed transcript and event ID in graph state. `decide` uses that state when building the prompt. The installed LangGraph is 1.2.24 and the installed PostgreSQL saver is 3.2.1. The saver opens a separate Psycopg connection with autocommit configured. Saver writes are independent of A. `backend/app/services/interview_runtime.py:38–39,351–371` · `backend/app/workflows/interview_graph.py:140–172` · `backend/app/main.py:27–33` · `backend/.venv/Lib/site-packages/langgraph/checkpoint/postgres/aio.py:70–94`. [LangGraph interrupt and resume](https://docs.langchain.com/oss/python/langgraph/interrupts) · [Checkpoint API](https://reference.langchain.com/python/langgraph/checkpoints/)
4. **Inline metrics transaction B.** The LLM adapter awaits a usage INSERT before returning. `record_usage` opens a separate SQLAlchemy session. `commit()` flushes the INSERT, whose immediate session foreign-key check requests `FOR KEY SHARE` on A’s interview row. The provider’s HTTP timeout does not cover B. `backend/app/workflows/interview_graph.py:27–42,166–172` · `backend/app/services/llm.py:57–67,84–99,111–136` · `backend/app/services/usage.py:32–67` · `backend/app/models/usage_record.py:19–25`. [PostgreSQL row locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS)
5. **Publication and follow-up.** Once the graph returns, A persists the resulting turn and stages `AnswerEvent` with the request payload and response. A releases its lock when the transaction context exits. The following answer-ID lookup can start a new read transaction and is used to queue in-process evaluation/report work. This later work is outside A’s row lock. `backend/app/services/interview_runtime.py:269–289,372–394` · `backend/app/services/interview_records.py:104–109`.

```mermaid
sequenceDiagram
    participant H as Answer handler
    participant A as Domain transaction A
    participant G as LangGraph and decision
    participant C as Checkpoint connection
    participant B as Usage transaction B

    H->>A: Begin and lock interview FOR UPDATE
    A->>A: Check committed event and eligibility
    H->>G: Await graph resume while A is open
    G->>C: Read and write checkpoint independently
    G->>G: Obtain provider result
    G->>B: Await usage INSERT and commit
    Note over A,B: B needs KEY SHARE. A waits indirectly for B.
    Note over G,C: If graph finishes, its checkpoint may already show the next turn
    H->>A: Stage next question and answer event
    H->>A: Commit and release row lock
    H-->>H: Queue evaluation and report after commit
```

## 3. PostgreSQL usage contention · AS-01

The [previous rollback-only database probe](POSTGRESQL_SUBMISSION_INVESTIGATION.md#4-observed-database-probe) used the running local PostgreSQL 17.11 schema and a completed session. Under `FOR UPDATE`, the real FK INSERT waited **849 ms**, returned SQLSTATE `55P03` at the configured lock timeout, and the observer identified A as B’s blocker. With `FOR NO KEY UPDATE`, the insert completed in **8 ms**. A second `FOR NO KEY UPDATE NOWAIT` still returned `55P03`. Both probe inserts were rolled back and the persisted probe count was zero. Those numbers are prior single observations, rather than estimates of production latency.

The dependency is **B → A in PostgreSQL and A → B through the Python await chain**. The database can see A idle in a transaction and B waiting on the transaction ID. The reverse dependency does not need to exist in PostgreSQL’s lock graph, so deadlock detection may never return `40P01`. If a server-side timeout terminates B, the best-effort usage writer catches the exception and the graph may continue. HTTP success alone therefore misses the fault if the metrics row was dropped. `backend/app/services/interview_runtime.py:249–269` · `backend/app/services/usage.py:44–67`. [PostgreSQL timing settings](https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-LOCK-TIMEOUT)

**Recommended fix.** Scope `FOR NO KEY UPDATE` to the answer owner lookup. With the installed PostgreSQL dialect, `.with_for_update(key_share=True)` emits that mode. Keep the ownership filter and writer serialization. Follow up by bounding usage persistence and moving that best-effort write outside the locked transaction when the metrics delivery policy is defined. Avoid treating a larger timeout or another LLM retry as a lock fix. [SQLAlchemy locking options](https://docs.sqlalchemy.org/en/20/core/selectable.html#sqlalchemy.sql.expression.GenerativeSelect.with_for_update)

**Safe regression.** Reuse the bounded two-connection probe in isolated test PostgreSQL. At the HTTP boundary, stub the provider below `complete_json` and keep the real writer. Require one answer, one decision usage row, one transition and a bounded response. Existing integration tests replace `complete_json` in the graph and bypass the inline usage write. `backend/tests/integration/test_interviews.py:29–78,232–253`.

## 4. Checkpoint and answer consistency · AS-02 and AS-03

### AS-02 · The graph is ahead when the domain write fails

`graph.ainvoke` returns the next turn before the service calls `persist_turn` and adds the `AnswerEvent`. In the offline probe, I raised at `persist_turn`, immediately after the real graph returned. The simulated domain transaction rolled back without an answer. The checkpoint contained the next question and the old event marker. Resubmitting the same event missed the committed-event lookup and then hit `QUESTION_NOT_CURRENT` because it still named the old question. Reopening an active session can expose the checkpoint question alongside incomplete relational history, since the detail endpoint reads from both stores. `backend/app/services/interview_runtime.py:249–257,351–394` · `backend/app/services/interview_records.py:55–99`.

**Recommended fix.** Add reconciliation before declaring a stale question. Associate an accepted event with its input question, transcript identity and checkpoint transition. If graph completion is already known for that event, recover or reconstruct the domain result once and replay it. Otherwise return an explicit recoverable state. A durable operation record or consistent single commit boundary is a longer-term design choice. Simply strengthening LangGraph’s own durability does not make its independent commit atomic with SQLAlchemy.

**Safe regression.** In a disposable migrated database, fail after graph return and before the domain commit, then retry both with the same event and through the interview detail route. Assert that the service returns one coherent state, keeps one answer and one next-question record, and avoids advancing the graph twice.

### AS-03 · A different event can reuse the earlier decision input

This is an earlier failure window, where the interrupt has been consumed but the decision has failed. The real in-memory graph showed `next=('decide',)`, retained the first event ID and still showed the same question. A same-event retry advanced and staged one answer after either a stubbed provider failure or a direct task cancellation inside the provider stub. Those are useful recovery cases.

A different event for the same question also passed the runtime’s question check. The decision prompt contained the **first** synthetic transcript. The domain append used the **second** request’s event ID and transcript and returned an accepted answer. The checkpoint event marker remained the first event. The probe captured the model input through a stub, so this demonstrates a disagreement between the decision input and staged answer, with no real model invocation. `backend/app/workflows/interview_graph.py:140–173` · `backend/app/services/interview_runtime.py:251–257,355–370,379–389`. [LangGraph persistence and pending writes](https://docs.langchain.com/oss/python/langgraph/persistence)

**Recommended fix.** Inspect the pending checkpoint work and bind resume/recovery to the original question, event and normalized confirmed transcript identity. An identical retry can continue the earlier work. A changed payload or event should get a specific conflict or go through an explicit replace/restart operation that invalidates the prior work. Apply the same input check when replaying a committed event if the client sends a different body under the same key. Prefer an opaque version or a digest over logging transcript contents.

**Safe regression.** Force a decision failure after the interrupt has accepted the answer. Repeat with the original event, a different event with a different transcript, and the original event with a changed transcript. Capture which synthetic text reached decision logic and match the checkpoint marker to the committed event. A rejection must leave no answer row and must not advance the graph.

## 5. Races at start, expiry and close · AS-04 and AS-05

| Scenario | Evidence and consequence | Recommended fix and safe test |
| --- | --- | --- |
| **AS-04 · Two starts on one interview** | `start_interview` unlocks a `created` row before planning, then reacquires it to mark it active. Two Graph runs can plan for the same thread. In the controlled probe both plans ran, only one domain opening was staged, and the latest checkpoint and second response used another question ID. A client holding the first ID can fail the current-question check. Submitting a checkpoint-only ID can encounter the answer-question FK if that question was never saved. The latter PostgreSQL effect was not injected in this phase. `backend/app/services/interview_runtime.py:196–228,355–370` · `backend/app/models/answer_event.py:20–25`. | Claim the start briefly under the domain lock with an attempt identifier, then plan once outside the lock. Publish only the matching attempt and replay its opening to other callers. Test with two barriers, a stub planner and one active interview. Assert one plan, one opening and the same checkpoint and relational question. |
| **AS-05 · Manual close and a later start** | Manual close sets the SQL-model status and builds a closing response from a local copy of graph values. With retained history the interrupted graph snapshot remains active. The offline probe returned `complete` on end and the old `active` checkpoint on a later start against the same ID. Expiry likewise sets SQL status complete before returning 409. If completion purged the checkpoint, the start projection can lack the required `current_turn`; this variant is source-derived. `backend/app/services/interview_runtime.py:42–48,203–208,265–271,292–348`. | Make committed terminal status authoritative for start/resume. Resolve terminal responses from durable domain data and make graph cleanup/reconciliation explicit. Test close/start with and without retention, expiry, and the race where end acquires the lock before a new answer. |
| **Post-commit gap · Follow-up work may be skipped** | The response and answer can be committed before the service reads the answer ID and queues the tasks. Interruption in this interval can leave evaluation unscheduled. Idempotent replay returns the response early and does not enqueue missed work. Source-confirmed sequencing, process-loss timing untested. `backend/app/services/interview_runtime.py:249–257,269–281`. | Make processing recoverable by committed event ID and de-duplicate worker claims. In a disposable fixture inject cancellation immediately after commit, retry the request, and assert the saved response and exactly one recoverable evaluation. |

## 6. Timeout, retry and cancellation · AS-06

| Boundary | Observed behavior | Consequence or recovery |
| --- | --- | --- |
| Provider transport | The OpenAI-compatible adapter configures `llm_timeout_seconds` at 25 s by default and sets SDK `max_retries=0`. The application retries malformed, empty, truncated or schema-invalid output up to three attempts. Other provider/transport exceptions are wrapped as `LLMError` after failure telemetry. | The duration of the whole answer is not capped by a single 25 s provider timeout. Bound the decision and telemetry separately, classify retryable transport failures explicitly and use jitter only when repeating the same durable operation is safe. `backend/app/core/config.py:17–26` · `backend/app/services/llm.py:52–136`. |
| Start versus answer | Start has a 90 s default `asyncio.wait_for` around graph planning. Answer awaits the graph directly. The interview-duration check runs before the resume, so it is an admission check. | A database wait after a provider response can hold the request past the provider timeout. An outer deadline requires reconciliation of any checkpoint or answer already written. `backend/app/services/interview_runtime.py:211–218,249–271,355–371`. |
| Server task cancellation | Python’s `CancelledError` bypasses the broad `except Exception` handlers. Entered async contexts unwind when cancellation is propagated. The in-memory cancellation inside a stubbed decision retained the original event and left the graph at `decide`. The identical retry advanced once. | Cancellation after the graph advances has a different outcome. Cancellation while PostgreSQL is flushing/committing can leave the outcome ambiguous to the caller, so recover by event ID and checkpoint state before retrying. `backend/app/services/llm.py:121–136` · `backend/app/services/usage.py:43–67` · `backend/app/services/interview_runtime.py:249–269`. [Python cancellation](https://docs.python.org/3/library/asyncio-exceptions.html#asyncio.CancelledError) |
| Browser close, network loss or user retry | The answer fetch receives no abort signal or explicit deadline. The panel retains its event in a React ref until success, allowing in-place retry. The server route has no explicit disconnect monitor in its answer handler. The shared frontend client primarily exposes a message rather than a typed error code. | A live disconnect is not equivalent to the direct cancellation tested in memory. Treat missing responses as unknown outcomes, keep the original event identity across recovery, and distinguish conflict, still-processing, transport failure and replay. Avoid persisting transcripts in browser storage simply to preserve an event ID. `frontend/src/shared/api/interviews.ts:24–49,108–121` · `frontend/src/features/interview/InterviewPanel.tsx:76–80,184–211,256–264` · `backend/app/api/interviews.py:84–93`. |

**Safe failure matrix.** Use an isolated service harness with a fake provider, a disposable database and explicit barriers. Exercise five points independently: before graph resume, after interrupt consumption, after next checkpoint, before domain commit, and after commit before HTTP delivery. Inject either a deterministic error or cancellation. Verify the result through the answer endpoint, session detail, stored answer count and checkpoint marker. Also test concurrent same-event replay and different-event attempts on the same question. The invariant is agreement between the committed answer, decision input, checkpoint event and returned turn. Simulate socket disconnect separately under a local ASGI server to test the actual deployment behavior. None of those tests requires live DeepSeek.

## 7. Validation boundaries and skills used

This phase exercised the real answer/start/end runtime and compiled LangGraph with an in-memory checkpointer, stubbed provider and simulated domain transactions. It produced six distinct outcomes, including the two retry variants after provider failure, direct cancellation inside the decision, an injected post-graph write failure, retained manual close, and a controlled two-start race. The fixture disabled client network connections and used only synthetic text. The prior PostgreSQL probe supplies the database-lock evidence. Production frequency, actual PostgreSQL checkpoint failure timing, real socket cancellation and the database/HTTP end-to-end behavior remain unmeasured.

All four installed instructions were read in full during this task. The applicability and concrete use were as follows.

| Skill | Evidence of reading and use |
| --- | --- |
| **Graphify** | Read all 825 lines of `SKILL.md` and the relevant query reference. Reused the existing graph, ran query/path before source review, and then ran a vocabulary-checked DFS. Source verification resolved the inferred background-report edge versus the inline decision flow. |
| **FastAPI** | Read all 358 lines and the dependencies reference. Checked the installed request/function exit stacks, matched both DB dependencies to the route, and mapped the response/background boundary and proposed endpoint regression. |
| **LangChain Build Agent** | Read all 152 lines. Checked dependency constraints and installed LangGraph/Psycopg saver code. The dedicated documentation MCP was unavailable, so I followed the official documentation and API reference indexes. Exercised actual interrupt/resume and recovery on the existing graph with a synthetic provider. |
| **Python Resilience** | Read all 195 lines and the applicable patterns for bounded deadlines, dependency injection and graceful failure. Traced retry classifications and deadlines through the adapter and runtime. Used bounded failure/cancellation fixtures and separated timing guards from idempotency and checkpoint repair. |

Only this investigation report was added. The existing architecture reports and graph were reused as inputs. Implementation proposals remain pending.
