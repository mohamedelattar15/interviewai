# PostgreSQL interview submission stall

**Technical investigation · 4 December 2026 · InterviewAI**

## 1. Finding and validation status

**The PostgreSQL blocking mechanism was reproduced.** On InterviewAI’s running local PostgreSQL 17.11 database, connection B attempted an actual `usage_records` INSERT referencing an interview row locked by connection A. A third connection observed a `Lock / transactionid` wait and identified A as B’s blocker through `pg_blocking_pids`. The insert exited with SQLSTATE `55P03` when the test’s 850 ms lock timeout expired.

The answer path contains both sides of that dependency. It holds `FOR UPDATE` on the session while awaiting LangGraph. The graph calls the LLM adapter, which awaits usage persistence in a different database session before returning. PostgreSQL immediately validates the usage row’s foreign key to the interview and needs a conflicting `FOR KEY SHARE` lock. The answer transaction can therefore wait on a task that cannot finish until the answer transaction releases its lock. One answer request is sufficient.

**Evidence boundary.** The probe reproduced the actual FK insert and row-lock conflict in the project database. It used a completed session, independent connections, a synthetic usage row and rollback. It did not invoke the HTTP endpoint, LangGraph or DeepSeek. The wiring from the HTTP handler to the conflict is established by source inspection. End-to-end reproduction and attribution to any previously observed user session remain separate validation steps.

## 2. Graphify trace and source references

I ran `graphify query 'submit_answer owned_interview advance_interview decide complete_json record_usage UsageRecord'`. The query located the API, session runtime, decision node, LLM adapter, usage service and model. A shortest-path query favored the inferred background-report branch, which is a separate flow. Reading the located source resolved the blocking path as `answer → submit_answer → advance_interview → graph.ainvoke → decide → complete_json → record_usage`.

| Component | Relevant behavior | Source |
| --- | --- | --- |
| FastAPI answer route | Injects a fresh domain session and a distinct identity dependency. Awaits `submit_answer`. | `backend/app/api/interviews.py:84–93`, `backend/app/auth.py:71–108` |
| Answer transaction | Opens `db.begin()` at line 249, locks the session at 250, checks the event ID and status, and awaits advancement at 269. | `backend/app/services/interview_runtime.py:239–281` |
| Lock acquisition | Applies `Select.with_for_update()` to the owner-scoped session row. | `backend/app/services/interview_records.py:20–29` |
| LangGraph resume | Reads the checkpoint and resumes the current question by thread ID. Domain inserts happen after graph advancement returns. | `backend/app/services/interview_runtime.py:351–394`, `backend/app/main.py:27–33` |
| Usage context | The graph sets the session ID from its interview state and passes it to the decision call. | `backend/app/workflows/interview_graph.py:27–42`, `:153–173` |
| LLM adapter | Awaits usage persistence before returning valid JSON, and before raising on covered provider/output failures. | `backend/app/services/llm.py:57–99`, `:100–136` |
| Usage writer and constraints | Opens an independent session, stages the usage row, and flushes it at commit. The row references both the session and the user. | `backend/app/services/usage.py:32–67`, `backend/app/models/usage_record.py:19–25`, `backend/migrations/versions/ccef38f9e22c_add_usage_records.py:21–44` |
| Session factory | Supplies separate AsyncSession instances from a common engine and pool. | `backend/app/db/session.py:7–20` |
| Idempotency | The handler returns the saved response for a committed event ID, backed by a session/event unique constraint. | `backend/app/services/interview_runtime.py:249–257`, `backend/app/models/answer_event.py:15–25` |

## 3. Transaction boundaries and lock order

| Transaction or stage | Connection and lifetime | Order and effect |
| --- | --- | --- |
| Identity lookup | FastAPI uses `get_async_session` for cookie/token/user or local-user resolution. The first local-user bootstrap can commit and refresh its row. | This session is separate from the domain session supplied by `get_fresh_async_session`. Ordinary lookup uses reads. |
| **A · Answer** | A fresh SQLAlchemy session begins at line 249. The context manager commits on success and rolls back on a propagated exception. | Acquires `FOR UPDATE` on the selected interview row **before** checking for an existing event and awaiting the graph. If the graph returns, A stages the question/answer records and any completion fields, then exits the transaction. |
| Checkpoint operations | The lifespan builds a separate `AsyncPostgresSaver`. The installed saver opens a Psycopg connection with autocommit enabled, uses its own cursor/pipeline handling and serializes access to a single connection. | The checkpoint read and graph checkpoint writes do not enlist in A. Checkpointer contention and the graph/domain commit gap remain separate concerns. |
| **B · Usage** | `record_usage` creates another AsyncSession through the same factory. `db.add` stages the row. `await db.commit()` flushes the pending INSERT, then commits if it succeeds. | The INSERT checks the session and user FKs. The local catalog shows the session FK’s insert trigger before the user FK’s insert trigger. The session check requests `FOR KEY SHARE` on the same interview row held by A. |
| Post-commit read | After A exits, the original session can autobegin again to read the new answer ID and queue tasks. | The A row lock has already been released. This read cannot explain a wait before A commits. |
| Evaluation and report | FastAPI queues the work after the domain commit. Starlette’s response implementation sends the body before awaiting background tasks. Evaluation/report open their own SQLAlchemy sessions and can log additional usage. | These operations are outside A’s lock interval. Long report processing can appear slow independently of the answer lock. |

SQLAlchemy’s unit of work defers the usage INSERT until flush, which commit includes. Catching an exception in `record_usage` handles an error after PostgreSQL returns one. It cannot finish a lock request while PostgreSQL is still waiting. The provider’s HTTP timeout controls the DeepSeek request, and the start-interview timeout wraps a different route. Neither bounds the usage flush on answer submission. [SQLAlchemy transaction management](https://docs.sqlalchemy.org/en/20/orm/session_transaction.html) · [Starlette background tasks](https://starlette.dev/background/)

### Sequence diagram

```mermaid
sequenceDiagram
    participant C as Browser
    participant R as FastAPI answer handler
    participant A as SQLAlchemy A
    participant G as LangGraph and LLM adapter
    participant K as PostgreSQL checkpointer
    participant B as SQLAlchemy B
    participant P as PostgreSQL interview row

    C->>R: POST interview answer with event ID
    R->>A: begin at line 249
    A->>P: SELECT interview FOR UPDATE
    P-->>A: row lock granted
    A->>A: check event, status and limits
    R->>G: await graph resume while A is open
    G->>K: read checkpoint and process resume
    G->>G: await provider response or handle provider failure
    G->>B: await record_usage
    B->>P: INSERT usage record checks FK with FOR KEY SHARE
    Note over A,B: B waits for A's row lock. A awaits B indirectly through the graph.
    Note over A,P: A has not reached its domain flush or commit.
    P-->>B: Probe only: lock timeout returns 55P03
    Note over R,G: If a lock wait errors and is swallowed by usage logging, the graph can continue.
```

### Blocking condition and deadlock classification

The PostgreSQL backend executing B has an SQL lock dependency on A. The reverse dependency lives in the Python await chain. While A is idle on the database side, PostgreSQL’s lock graph need only show **B → A**. That is why this application-level wait cycle can remain unresolved by the server’s deadlock detector. The observed error was `55P03` from the deliberately configured lock timeout. SQLSTATE `40P01` would indicate a PostgreSQL-detected deadlock. On the investigated Compose database, the inspection connection’s default `lock_timeout`, `statement_timeout` and `idle_in_transaction_session_timeout` were all zero, and `deadlock_timeout` was 1 s. Application connections can have other overrides. An external cancellation, disconnect that closes A, or a timeout can break the cycle. [PostgreSQL row-lock compatibility](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS) · [PostgreSQL 17 FK trigger implementation](https://raw.githubusercontent.com/postgres/postgres/REL_17_STABLE/src/backend/utils/adt/ri_triggers.c) · [Trigger order](https://www.postgresql.org/docs/17/sql-createtrigger.html) · [Timeouts](https://www.postgresql.org/docs/17/runtime-config-client.html#GUC-LOCK-TIMEOUT) · [SQLSTATE codes](https://www.postgresql.org/docs/17/errcodes-appendix.html)

The dependency requires a new active answer that reaches the LLM decision and records a non-null session ID. A committed idempotent retry returns before graph execution. The inactive and expired branches bypass the decision, as do requests that fail ownership or current-question checks. The missing-API-key branch can raise before usage logging. A valid provider reply is enough to trigger the conflict.

## 4. Observed database probe

The existing Compose PostgreSQL 17.11 instance showed both usage foreign keys as validated and non-deferrable. The probe used two separate PostgreSQL connections and a third observer, a pre-existing completed interview, unique synthetic usage IDs, an 850 ms lock timeout and a 1.8 s statement timeout. It checked for custom triggers and rewrite rules before inserting. Both test transactions were rolled back.

| A’s lock or operation | B’s operation | Observed result |
| --- | --- | --- |
| `FOR UPDATE` | Real usage-row INSERT with the same interview FK | `55P03` after **849 ms**. Observer saw `Lock / transactionid` and confirmed A blocked B. |
| `FOR NO KEY UPDATE` | Same kind of usage INSERT while A remained open | `00000` in **8 ms**. The insert returned one row and the observer saw no dependency on A. |
| `FOR NO KEY UPDATE` | A second `FOR NO KEY UPDATE NOWAIT` on the same row | `55P03` immediately, confirming competing writers still conflict. |

The final lookup found **zero persisted synthetic usage rows**. Timings are single local observations, useful as evidence of the sequence. [PostgreSQL blocker functions](https://www.postgresql.org/docs/17/functions-info.html) · [PostgreSQL wait events](https://www.postgresql.org/docs/17/monitoring-stats.html)

## 5. Alternative explanations and discriminators

| Alternative | Signal that separates it from this result |
| --- | --- |
| Slow DeepSeek call or JSON retries | The delay accumulates in the provider call/retry timings before B’s usage INSERT. The database probe reproduced the wait without any LLM request. The distinguishing app observation would be provider return followed by a blocked telemetry INSERT. |
| SQLAlchemy connection-pool exhaustion | B waits to acquire a connection and has no executing INSERT/backend PID for the observer. This probe used distinct backend PIDs and identified B’s PostgreSQL wait. Pool exhaustion is still possible under load and can indirectly prolong A. |
| Another answer, manual end, delete or external locker | A itself can wait for `FOR UPDATE`; `pg_blocking_pids(A)` would identify a different blocker. In the reproduced pair, the observer identified A as B’s blocker. |
| LangGraph saver queue or checkpoint SQL | The wait is at a saver cursor/checkpoint read or write, before telemetry begins or after it returns. The three-connection probe bypassed the saver and still reproduced the FK wait. |
| Background evaluation or report | Normal execution queues it after the domain commit and sends the response body before running it. A slow test client or report page can expose its runtime separately. The blocking usage call identified here is in the inline decision. |
| Aborted transaction or checkpoint mismatch | An immediate `QUESTION_NOT_CURRENT`, duplicate conflict, or missing saved event points toward retry/state recovery. It has a different signature from a live usage INSERT blocked by A’s row lock. |
| Different schema, timeout or target DB | Verify the application points to the inspected database, that the FK is enforced, and that the metrics attempt has the same session ID. Application-specific connection settings can change how long the wait lasts. |

## 6. Minimal reproducible test design

Run these steps on a local PostgreSQL instance with the application schema and a pre-existing completed test fixture owned by a valid user. In both psql sessions set `session_id` to the fixture UUID. Set boundaries before acquiring any lock. Use an observer connection to check B’s wait without leaking query contents or candidate data.

**Connection A**

```sql
BEGIN;
SET LOCAL lock_timeout = '850ms';
SET LOCAL statement_timeout = '1800ms';
SET LOCAL idle_in_transaction_session_timeout = '5s';
SELECT pg_backend_pid();
SELECT 1
FROM public.interview_sessions
WHERE id = :'session_id'::uuid AND status = 'complete'
FOR UPDATE;
-- Require one row. Leave A open until B has been observed.
```

**Connection B**

```sql
BEGIN;
SET LOCAL lock_timeout = '850ms';
SET LOCAL statement_timeout = '1800ms';
SET LOCAL idle_in_transaction_session_timeout = '5s';
SELECT pg_backend_pid();
INSERT INTO public.usage_records
    (id, user_id, session_id, request_id, provider, model_name,
     task, prompt_version, attempt, status, price_schedule_version)
SELECT gen_random_uuid(), user_id, id, gen_random_uuid()::text,
       'lock-investigation', 'stub', 'decide', 'investigation', 0, 'ok', 'investigation'
FROM public.interview_sessions
WHERE id = :'session_id'::uuid
RETURNING request_id;
-- Inspect SQLSTATE immediately, then ROLLBACK in B and A.
```

Coordinate the probe from a harness so B starts after A confirms the lock. Poll `pg_stat_activity` for B’s PID and check `A_pid = ANY(pg_blocking_pids(B_pid))` while B’s statement is pending. Always roll back both connections in cleanup. Repeat with A using `FOR NO KEY UPDATE`. Finally, while that lock is held, try a second `FOR NO KEY UPDATE NOWAIT` on the same row. Use unique synthetic request IDs and verify zero persisted rows from an independent connection.

**Expected outcome and failure criteria.** The pre-fix probe should show B waiting on A and then returning `55P03` under the local lock timeout. The compatible-lock control should insert exactly one row while A is still open, then roll back. The writer control should fail with `55P03`. A missing fixture, unexpected SQLSTATE, blocker other than A, faulty control, unexpected persisted row, or harness deadline is a failed or inconclusive probe. A fast provider stub alone cannot establish that the usage persistence path was exercised.

## 7. Recommended minimal fix for approval

For the answer path, acquire PostgreSQL **`FOR NO KEY UPDATE`** on the interview row. In the installed SQLAlchemy 2.0.58 dialect, an offline compilation check showed that `.with_for_update(key_share=True)` renders `FOR NO KEY UPDATE`. Adding `read=True` changes the SQL to `FOR KEY SHARE`. Use an explicit opt-in for answer submission in the owner lookup so the change is limited to the reproduced path. The answer flow mutates status and completion time and does not change the referenced session key. A second answer still conflicts, preserving the current serialization and committed-event replay behavior. `DELETE` and key-changing updates also conflict with this lock. [SQLAlchemy locking options](https://docs.sqlalchemy.org/en/20/core/selectable.html#sqlalchemy.sql.expression.GenerativeSelect.with_for_update) · [PostgreSQL lock matrix](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS)

This change removes the demonstrated incompatibility without requiring a schema, dependency or API change. Slow provider work still stretches the answer transaction. As a separate resilience improvement, bound telemetry persistence and consider writing usage after the domain transaction releases its lock, while preserving usage recorded for failed provider calls. Merely adding provider retries or increasing its timeout leaves this dependency intact. A hard endpoint timeout can limit harm but requires explicit attention to checkpoint and answer consistency before retrying.

## 8. Regression test strategy

1. **Lock-mode contract test.** Compile the answer-specific owner query for PostgreSQL and assert it renders `FOR NO KEY UPDATE`, retains both ownership predicates and never substitutes `FOR KEY SHARE`. Keep the two-connection compatibility/serialization probe against real PostgreSQL as integration coverage.
2. **Endpoint regression with a fake provider and real persistence.** Use an isolated, already migrated test PostgreSQL instance. Stub the DeepSeek transport or the chat completion call below `complete_json`, returning a valid `DecisionOutput` and fixed usage. Keep `record_usage`, the interview runtime and checkpoint path real. Seed one owned active interview and submit its current question with a unique event ID. Apply a finite database guard around the telemetry write and a generous overall test deadline. Require an HTTP 200, exactly one answer event, one decision usage row on the same session, and the expected next turn. A pre-fix timeout may be caught by the best-effort metrics writer and still return HTTP 200, so success status alone cannot detect the bug.
3. **Concurrency and idempotency.** Submit the same event concurrently with a barrier after the first lock. Require the same accepted body, one advance, one answer event and one inline decision usage record. Submit two different event IDs for the same question next. After the first transitions the session, require the losing request to see the existing domain conflict behavior, with no duplicate advancement. Verify that a different session can advance independently.
4. **Failure and cleanup.** Force a provider failure and exercise real failed-usage persistence. Assert the intended failure response, release of the answer lock and retryability of the same event. Separately force bounded telemetry failure and check whether the best-effort policy still produces the expected answer without a stuck transaction. Keep evaluation/report usage separate from decision usage in assertions.
5. **Protect test isolation.** Existing interview tests replace `interview_graph.complete_json`, which bypasses the inline usage write in these tests. Existing usage tests exercise the writer directly without A’s row lock. Neither setup alone exercises the interaction. Use explicit fixtures, rollback/isolated data, bounded waits and failure diagnostics that print SQLSTATE and blocker relationship without candidate data. `backend/tests/integration/test_interviews.py:29–78` · `backend/tests/integration/test_usage.py:34–78`

## 9. Skills and scope

- **Graphify** located the components and separated an inferred background branch from the inline answer path verified in source.
- **FastAPI** guided the review of independent request dependencies, response timing and the endpoint regression boundary.
- **Python Resilience** guided the distinction between a provider retry, a database lock timeout, and a durable fix to the wait cycle.

This phase produced the report and ran bounded probes on the existing local database. Temporary writes were rolled back and separately verified absent. The application-source fingerprints were checked after the investigation. The fix is a proposal awaiting approval.
