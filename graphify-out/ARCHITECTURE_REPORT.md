# InterviewAI architecture audit

**Working tree reviewed on 4 December 2026 · Graphify 0.9.126 · Static analysis**

## Executive assessment

InterviewAI has a sensible shape for a personal app. Next.js owns interaction, FastAPI owns the HTTP boundary, LangGraph coordinates adaptive interviews, and PostgreSQL stores records and checkpoints. Express practice provides a useful browser-only path. The code is already divided into meaningful features and services. The main risk is coordination between a database transaction, the LangGraph checkpoint writer, DeepSeek, and usage logging during a single answer.

The most important result is a **potential indefinite wait when submitting an answer**. The request locks the interview row and awaits an LLM call. The LLM adapter in turn awaits a usage insert on a second connection whose foreign key references that row. The source path and PostgreSQL lock rules support this finding. Runtime reproduction remains pending. Other priorities are making the answer and checkpoint recoverable together, making report completion observable, and enforcing consistent retention rules across all terminal paths.

The repository is a viable single-user architecture once those paths are reliable. The limiting factors for concurrent usage are transaction duration, checkpoint connection sharing, non-durable background tasks, and unbounded reads. A distributed deployment would amplify these weaknesses.

## 1. Scope and repository structure

| Area | Role observed in the working tree |
| --- | --- |
| `frontend/src/app` | Next.js App Router pages for practice, history, profile, offers, settings, usage and legacy routes. |
| `frontend/src/features` | Interview orchestration and views, Express practice, profile editing and the usage dashboard. |
| `frontend/src/shared` | REST clients, browser speech adapter, local preferences and reusable UI. |
| `backend/app` | FastAPI routes, auth and consent dependencies, settings, SQLAlchemy models, services, schemas and LangGraph. |
| `backend/migrations` and `docker-compose.yml` | Alembic schema evolution and a local PostgreSQL 17 service. Compose starts the database. The app processes have separate entry points. |
| `shared/interview_questions.json` | Common fallback/Express question bank read by Python and imported by TypeScript. |
| `spike` | Earlier Phase 0 API with its own graph and LLM wrapper. It remains relevant to repository understanding and deployment documentation. |
| `docs`, `files`, `prompts`, `tools` | Architecture templates, historical design, phase plans, application prompt guidance and an evaluation variance tool. |
| `backend/tests`, `frontend/tests`, `.github/workflows/ci.yml` | pytest and Vitest coverage. CI provisions PostgreSQL, applies Alembic migrations and checks both applications. |

Graphify detected **219 inputs**, comprising **168 code/configuration files and 51 documents**. The semantic pass verified coverage through the last line of all 51 documents. The final graph has **1,408 nodes, 3,735 links and 78 communities**. The active application, spike, shared data, tests, pipeline and repository documentation were scanned. Local secrets, private uploads, dependency folders, Git internals, caches, build output and installed skill packages were outside the analysis corpus. A few formats and symbol-free files yielded limited structural output. For example, Graphify reported no nodes for `pyproject.toml` and limited symbols for three files. Configuration and shared-data relationships were checked directly where they mattered.

A Graphify link can represent an import, a call, containment or a documented concept. The export is undirected. Its integrity diagnostic found **387 dangling extraction endpoints, one self-loop and 310 relationships collapsed onto already represented endpoint pairs**. Graphify can recover some external references as nodes. The counts describe extraction coverage and relationship multiplicity. Dependency direction, coverage of dynamic calls and all material findings below were checked against source. [Graphify generated report](GRAPH_REPORT.md) · [Interactive graph](graph.html) · [Graph data](graph.json)

## 2. Module dependencies and coupling

```mermaid
flowchart LR
  User[Candidate] --> UI[Next.js practice and workspace]
  UI --> Express[Express practice]
  Express --> Local[Browser local storage]
  UI --> Voice[Browser speech adapter]
  Voice --> Speech[Browser or OS speech services]
  UI --> REST[FastAPI REST API]
  REST --> Runtime[Interview runtime]
  REST --> Context[Profile, CV and offer services]
  REST --> Metrics[Usage queries]
  Runtime --> Graph[LangGraph state machine]
  Graph --> Saver[Async PostgreSQL checkpoints]
  Runtime --> SQL[SQLAlchemy domain records]
  Saver --> DB[(PostgreSQL)]
  SQL --> DB
  Metrics --> DB
  Context --> Files[Private CV storage]
  Runtime --> Background[In-process evaluation and reporting]
  Graph --> LLM[DeepSeek JSON adapter]
  Background --> LLM
  Context --> LLM
  Context --> Fetch[DeepSeek offer fetch tool]
  LLM --> Metrics
  Bank[Shared question bank] --> Graph
  Bank --> Express
```

A separate import scan over `backend/app` found **56 Python modules and 146 directed in-repository imports**. The scan over `frontend/src` found **47 TypeScript modules and 92 directed in-repository imports**. These counts include type imports and exclude CSS/data edges, tests, generated modules and external packages. They complement the broader Graphify graph.

| Hotspot | Evidence and maintenance impact |
| --- | --- |
| Candidate API and persistence | `backend/app/api/candidate.py` has 14 direct internal imports and 312 lines. It combines profile, CV, jobs, consent, usage and writing endpoints. `services/candidate.py` has 351 lines and owns several different persistence lifecycles. A feature change can touch both shared surfaces. |
| Interview runtime | `backend/app/services/interview_runtime.py` has 405 lines and nine direct internal imports. It combines HTTP errors, database transactions, path-specific finalization, graph state, consent and background work. It is the most consequential coupling in the app. |
| Interview screen | `frontend/src/features/interview/InterviewPanel.tsx` has 449 lines. It combines API effects, recommendations, consent, TTS/STT, drafts, retry and view transitions. UI behavior can require changes across several asynchronous lifecycles in this file. |
| Frontend workspaces | The history and offers pages have 476 and 434 lines. Shared view, layout and status components already provide useful reuse. Data loading, filtering and rendering still share the same page-level state. |
| LLM adapter | `services/llm.py` has seven internal importers. A single gateway is an advantage. Its direct dependency on synchronous-in-the-request usage persistence currently couples all callers to metrics storage. |
| Shared data | Python locates the question bank through a fixed parent path. TypeScript imports it outside `frontend`, and the Next.js configuration sets the monorepo root accordingly. Both running applications need this directory in their build/deployment context. `interview_graph.py:17` · `expressQuestions.ts:1` · `next.config.ts:4` |
| Apparent import cycles | One Python component contains ten related ORM models connected through `TYPE_CHECKING`. The frontend loop is a runtime re-export of `ProjectList` and a reverse type-only import of `ProjectItem`. These are source/type relationships. This pass found no corresponding runtime import cycle in either group. `models/user.py:9` · `models/interview_session.py:10` · `ProfileItems.tsx:349` · `ProjectList.tsx:5` |

### Confirmed duplicate logic and contract drift

- **HTTP transport.** `interviews.ts:24` and `candidate.ts:97` independently set the API origin, credentials and JSON headers, catch network errors and parse server messages. `usage.ts`, `admin.ts` and `auth.ts` add other error behaviors and base-url handling. Consolidation at the transport boundary would make timeout, cancellation and 401/409/422 handling consistent while allowing multipart uploads and no-content responses.
- **Profile card markup.** `ProfileItems.tsx:27` and `ProjectList.tsx:7` each implement the same edit/remove card shell with the same CSS classes and controls. The domain forms differ and can continue to own their own inputs.
- **Interview completion.** `interview_graph.py:205` builds a natural closing with random identifiers. `interview_runtime.py:292` builds a manual closing with a deterministic ID, consent checks and cleanup. Expiry has a third terminal path at `interview_runtime.py:265`. These implementations already differ in report scheduling and retention.
- **Turn projection.** `interview_runtime.py:42` and `interview_records.py:69` independently reconstruct the graph turn and cap progress. TypeScript separately mirrors the Pydantic response contract. This makes a shape or indexing change easy to apply incompletely.
- **Prototype overlap.** The spike keeps an independent response wrapper, event loop launcher, checkpoint setup and LLM integration. Similar names such as `submit_answer` and `complete_json` resolve to different modules in Graphify. The prototype is useful evidence of early design, while current changes should be evaluated against the application on port 8001.

## 3. Frontend and backend communication

The browser sends credentialed JSON requests directly to FastAPI. The default origin is `http://localhost:8001/api/v1`, with the configured value supplied through a public Next.js environment variable. The backend allows the configured frontend origin through CORS and checks Origin on protected writes. The development launcher binds to loopback by default and selects the Windows-compatible asyncio loop. Legacy frontend login, register and account pages redirect, while the backend retains cookie-based identity and an explicit local development bypass. Keep that operational distinction visible when deploying. `frontend/src/shared/api/interviews.ts:1` · `backend/app/main.py:38` · `backend/app/core/request_origin.py:9` · `backend/app/auth.py:95` · `backend/run_dev.py:12`

| Flow | Observed behavior |
| --- | --- |
| Start simulation | `POST /interviews` creates a row. `POST /interviews/{id}/start` loads context, plans questions through the graph, and returns the first turn. The browser performs these serially. |
| Submit answer | The candidate can edit the transcript. The browser sends one event UUID, current question UUID, raw and confirmed text, input method and timestamps. The API checks row ownership and question currency. A matching committed event returns its serialized response. |
| Resume simulation | `GET /interviews/{id}` combines persisted history with the checkpoint when active. The browser restores the current question in written review mode. |
| End and see results | `POST /interviews/{id}/end` finalizes manually. The browser requests evaluations or a report through separate GET routes. The history page fetches the report once when selecting a session. |
| Express and settings | Browser-side only. Saved Express attempts and display preferences use local storage. Express retakes can be saved as new attempts. Express does not invoke the simulation REST API. |

The current voice transport is turn-based REST with a single JSON response per turn. Several JSON helpers set `Content-Type: application/json` on reads, which can add CORS preflights for cross-origin use. Interview fetches expose no abort signal or client deadline, while the usage dashboard uses an abort controller. The fetch code casts parsed JSON to types without runtime checks and largely discards error codes. Retaining codes such as `SESSION_EXPIRED`, `QUESTION_NOT_CURRENT` and `REPORT_NOT_READY` would let the UI choose the appropriate recovery. `frontend/src/shared/api/interviews.ts:24` · `frontend/src/shared/api/usage.ts:50` · `frontend/src/app/dashboard/page.tsx:93` · `backend/app/main.py:82`

## 4. LangGraph, LLM and speech integrations

### LangGraph lifecycle

The five graph nodes plan the interview, prepare a turn, prepare a follow-up, wait for an answer, and decide how to proceed. The wait node uses `interrupt`. The API resumes with `Command(resume=...)` and a stable session `thread_id`. The code bounds follow-ups and enforces the route. A shared bank pads insufficient valid plans. Provider or schema errors still propagate when plan generation cannot return a valid plan. The expected concepts from the plan flow into the adaptive decision prompt. The evaluation service currently substitutes `"n/a"` for those concepts. `interview_graph.py:51` · `interview_graph.py:140` · `interview_graph.py:219` · `interview_runtime.py:351` · `evaluation.py:67`

The checkpoint carries user/session identifiers, snapshots, turn state, the confirmed answer and accumulated usage. The application also stores turn records and raw/confirmed transcripts under the session. The checkpointer is created in app lifespan via a separate PostgreSQL connection, while the domain tables use SQLAlchemy. Each store supports useful capabilities, and the two commit boundaries require explicit recovery. The graph's `build_graph` docstring claims nodes must be synchronous even though the production plan and decide nodes are async and the app uses `AsyncPostgresSaver`. Treat that comment as stale when reasoning about the current runtime. `backend/app/main.py:27` · `workflows/state.py:51` · `interview_graph.py:95` · `interview_runtime.py:379`

### DeepSeek and quality

The shared adapter uses an OpenAI-compatible async client configured for DeepSeek and validates JSON through a Pydantic schema. It uses deterministic generation settings, disables thinking in the request and allows up to three attempts for malformed, truncated or invalid structured output. Network and provider exceptions exit the retry loop. The default configured timeout is 25 seconds per call. Orchestration supplies task-specific token limits, including 1,800 for planning and 150 for routing. Prompts wrap untrusted values as data and variables are bounded in several paths. Generation, decisions and evaluation run through the configured fast model. `backend/app/services/llm.py:39` · `backend/app/core/config.py:18` · `workflows/prompts/decide_user.txt` · `workflows/interview_graph.py:62`

The controller pays for a decision even when the last question or exhausted follow-up allowance already determines the route. Measuring the effect of skipping these calls would identify a cost and latency gain. The background evaluator uses qualitative rubrics and an evidence-first prompt, while the stored report can include partial rows. The existing variance tool offers a starting point for a small human-labeled EN/FR regression set. Usage approximates cost from a hard-coded versioned price schedule and primarily records the accepted attempt's tokens. Invalid retries and the offer fetch tool can consume budget outside the totals displayed. Treat the figures as measured coverage and estimated cost. `interview_graph.py:153` · `evaluation.py:127` · `tools/eval_variance.py:24` · `llm.py:85` · `usage.py:16`

### Speech-to-text and text-to-speech

`browserVoice.ts` wraps browser `SpeechRecognition` / `webkitSpeechRecognition` and `speechSynthesis`. Recognition runs in continuous/interim mode, accumulates text and restarts on end. It tolerates a small number of network failures and exposes written fallback. Synthesis chooses a matching voice and normally completes before opening the microphone, reducing echo. The app backend receives text via the answer endpoint. Depending on the browser, the browser speech service may receive microphone audio. `browserVoice.ts:64` · `browserVoice.ts:96` · `browserVoice.ts:115` · `InterviewPanel.tsx:129` · `backend/app/core/privacy_notice.txt:8`

The lifecycle is browser-dependent. The TTS promise settles on browser end/error callbacks and has no local watchdog. The recognition adapter aborts immediately on stop, so last interim words may need manual correction. Mid-session recovery depends on the browser's event sequence. First-voice latency, recognition failures, final transcript latency and manual fallback usage are absent from the backend usage view. The browser matrix in the repository is historical evidence and the audit did not exercise live browser speech. `browserVoice.ts:96` · `browserVoice.ts:144` · `browserVoice.ts:159` · `browserVoice.ts:182` · `files/BROWSER_MATRIX.md`

## 5. Findings and evidence

| Priority | Finding | Evidence and impact |
| --- | --- | --- |
| **P0** | **The answer path can wait on its own session lock.** | `submit_answer` enters a transaction and selects the interview `FOR UPDATE`. It awaits graph decision / LLM completion while still holding the lock. Usage logging opens another transaction and awaits insertion of a usage row referencing that session, whose PostgreSQL foreign-key check takes `FOR KEY SHARE`. The locks conflict. The first transaction awaits the second at the application level, so ordinary SQL deadlock detection may only see one database wait. The answer path exposes no outer deadline. Static finding, reproduction pending. `interview_runtime.py:249`, `:269`, `:361` · `interview_records.py:20` · `interview_graph.py:27`, `:166` · `llm.py:90` · `usage.py:44` · `usage_record.py:23`. [PostgreSQL 17 row locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS) · [PostgreSQL 17 FK enforcement code](https://github.com/postgres/postgres/blob/REL_17_STABLE/src/backend/utils/adt/ri_triggers.c) |
| **P1** | **A graph advance and the accepted answer can diverge.** | The graph resumes and writes its checkpoint before the SQL transaction commits the question, answer and response body. A crash or commit failure between those steps can leave the graph on a new question with no committed event for the retry. A repeated event can then fail the current-question check. Define a recoverable claim/commit boundary or reconciliation by event ID. `interview_runtime.py:249`, `:351` · `main.py:28` |
| **P1** | **Concurrent starts and retry-after-timeout are weakly coordinated.** | The service releases the row lock before planning and reacquires it afterward. Two starts can both see `created` and plan for the same graph thread. The browser clears its session ID on failure and retry starts with another create call. Slow or ambiguous failures can leave created rows and use the daily quota. Existing timeout handling is useful and fits a start claim plus resume-by-ID flow. `interview_runtime.py:123`, `:196` · `InterviewPanel.tsx:159` |
| **P1** | **Completion and consent vary with the route.** | Manual close checks history retention before scheduling the report or purging content. Natural completion schedules evaluation/report without that check. Expiry marks the row complete and returns 409, with no corresponding purge or report scheduling in the path. Personal development mode explicitly returns granted retention, so the mismatch chiefly affects the retained authenticated path and future deployment decisions. `interview_runtime.py:265`, `:279`, `:336`, `:392` · `consent.py:57` |
| **P1** | **Reports can remain incomplete or invisible.** | FastAPI background tasks execute in-process. A restart can lose queued work. Evaluations from separate submissions can race report generation, which stores the first report and returns it on later requests. Failed evaluations with stored rows are distinct from missing rows, yet the report missing counter only checks row presence and also iterates closing/unanswered turns. History performs a one-shot read and maps its failure to no report. `api/interviews.py:84` · `interview_runtime.py:272` · `evaluation.py:127` · `frontend/src/app/history/page.tsx:87` |
| **P1** | **Language support varies by layer.** | The API accepts EN/FR/ES/AR through a shared literal, and the question bank and speech adapter contain all four. The simulation picker exposes FR/EN and the closing map only has FR/EN. An ES/AR session accepted by the API can hit a missing map key on natural or manual finish. Align the accepted domain or make the full lifecycle handle every accepted language. `workflows/state.py:10` · `schemas/interview.py:10` · `interview_graph.py:21`, `:209` · `interview_runtime.py:309` · `InterviewSetup.tsx:118` |
| **P2** | **Earlier-question avoidance is not reliably chronological.** | The query orders question UUIDs descending, while question IDs are generated using `uuid4()`. It applies a fixed limit and passes the result to the planner, so the supposed recent set may exclude genuinely recent questions. Avoidance is also prompt-based. `interview_runtime.py:159` · `interview_graph.py:109` |
| **P2** | **Request correlation is inconsistent.** | The middleware resets the request ID context before copying it to the response header, so the header can inherit the default/outer value. Usage rows get an independently generated request ID. This complicates tracing a slow answer through HTTP, LLM and telemetry. `backend/app/main.py:47` · `core/logging.py:14` · `services/usage.py:49` |
| **P2** | **Offer import and CV processing have their own operational limits.** | Offer URL import sends the URL to the configured provider's fetch tool, blocks LinkedIn, handles payment/rate errors and returns a bounded preview. It bypasses the shared usage logger. CV files are local; extraction runs in a worker thread with a wait timeout and identifier scrubbing before LLM analysis. The local path and DB metadata need coordinated cleanup and backups. `offer_import.py:17` · `api/candidate.py:99` · `cv_storage.py:41` · `cv_extract.py:30` · `candidate.py:212` · `deletion.py:47` |

## 6. Performance and scalability

| Constraint | Effect as usage grows | Recommended checkpoint |
| --- | --- | --- |
| Provider calls on the request path | Opening a session waits for planning. Every accepted turn waits for a routing decision and usage persistence, then the browser waits for TTS before listening. Invalid output retries multiply provider latency. | Measure start and submit p50/p95, provider status/attempt count, telemetry persistence, and browser time to first speech. Remove the deterministic decision calls after verifying report and usage behavior. |
| Database locks and connection use | A slow answer holds its row transaction. Evaluation and report tasks also keep a DB session open across provider I/O. LangGraph checkpoint operations share the lifespan saver connection per process. | Shorten domain transaction boundaries and instrument connection-pool wait, time held, and checkpoint operations. Validate contention with a fake LLM and real PostgreSQL before changing deployment scale. |
| Unbounded history and aggregation | Interview listing retrieves full user history; the UI paginates after filtering. Progress makes up to eight separate report requests. The usage dashboard reads every row in its range into Python and sorts latencies for p95. The recent journal is already bounded. | Apply pagination/limits server-side, have progress read a summary or bounded batch, and index/aggregate usage by actual filters after checking query plans. `interview_records.py:46` · `history/page.tsx:123` · `usage.py:107` · `:211` |
| Synchronous local processing | Express rebuilds and parses its local-storage snapshot. CV writes use local disk and PDF parsing uses a thread. These work for personal volume and need explicit limits before several browsers or instances share the application. | Measure real storage growth, provide retention or export for attempts, and bound concurrent CV processing. `expressAttempts.ts:27` · `cv_storage.py:41` · `cv_extract.py:30` |
| Worker and host scaling | Session/login rate limits use process memory. The daily quota is a count before insert. Background jobs and uploaded files are process/host-local. Multiple replicas can disagree about limits or stop midway through asynchronous work. | Keep single-instance operation predictable. Add a durable job mechanism and shared quotas/storage only if deployment requirements justify them. PostgreSQL can carry the first durable queue/outbox. `core/rate_limit.py:12` · `interview_runtime.py:128` · `docker-compose.yml:1` |

## 7. Prioritized engineering sequence

1. **Make answer submission complete reliably.** Decouple usage insertion from the locked transaction, or make its transactional relationship explicit. Validate with PostgreSQL and the real usage writer under a stubbed provider. Exercise successful answers, provider failures, missing metrics storage and same-event retry. Measure bounded response time.
2. **Define one recoverable lifecycle.** Establish how create, start, answer, end and expiry claim work and commit or reconcile between domain rows and checkpoints. Use one finalization policy for consent, cleanup, idempotency and reporting. Test interruption between checkpoint and domain commit, concurrent starts, and delete during processing.
3. **Make evaluation/report status visible.** Persist pending/running/failed/ready stages and define how a report is regenerated after late evaluations. Test restarts and repeated requests. Align closing and language behavior across all accepted languages.
4. **Improve the existing transport and telemetry.** Unify REST error codes, deadlines and cancellation. Correlate HTTP, stage timing and provider attempts. Verify cost coverage for retries and offer import, then add data-side pagination and measured aggregation.
5. **Reduce accidental coupling where changes are made.** Extract the interview lifecycle and voice lifecycle from the presentation boundary as the affected behavior is tested. Unify the duplicated card shell and REST transport. Use the existing Markdown docs to record current domain boundaries and label legacy design explicitly.

## Verification and limitations

The audit used Graphify's structural extraction, three semantic extraction workers, graph queries and source cross-checks. Launching the application, running tests, calling DeepSeek, measuring real traffic, recording audio and checking live browser support were outside the requested static analysis. Test sources were inspected for intended coverage. The main interview integration tests patch `complete_json`, so those paths do not directly exercise the lock interaction around the real usage writer. [Graphify generated report](GRAPH_REPORT.md)

The repository already contained changes. Application sources were read in place and analysis output was written under `graphify-out`. The final file-hash check found no changes to application source. The project instructions changed independently during the scan and their updated version was re-indexed. The graph describes the working tree at the time of the audit.
