# InterviewAI: Development Roadmap

## 1. Delivery strategy

Do not attempt to implement every feature at once. The first objective is to prove the difficult technical loop:

**Browser speech → confirmed answer → FastAPI → LangGraph + DeepSeek decision → next spoken question.**

Build a thin end-to-end slice first. Add CV intelligence, dashboards and further languages after the loop is reliable.

The estimates below are planning ranges for one developer and must be adjusted after the technical spike. The repository has begun Phase 0; the MVP phases and acceptance criteria below are planned work, not completed features.

## 2. Phase 0: Technical risk spike (3 to 5 focused days)

**Goal:** prove the browser voice layer, FastAPI, LangGraph and DeepSeek cooperate in one interview loop in English and French.

Tasks:
- create a minimal FastAPI application;
- create a minimal browser page with speech recognition, speech synthesis and a Done button;
- add an editable transcript field and a typed fallback;
- call DeepSeek from the backend with JSON output and Pydantic validation;
- build a tiny LangGraph graph with `interrupt()` and `Command(resume=...)`;
- run at least three consecutive turns in English and in French;
- test in at least Chrome and Edge, and record what happens in another browser;
- log latency per stage and every failure, including invalid or empty JSON.

Acceptance criteria:
- three consecutive question-answer turns work in each language;
- no API key appears in browser code or logs;
- submitting the same answer event twice does not advance the graph twice;
- restart behavior is documented;
- latency from answer submission to the start of the next spoken question is measured;
- token usage per turn is measured and compared with `LLM_AND_COST.md`;
- an unsupported-browser fallback is demonstrated.

**Do not proceed to full feature development until this passes.**

## 3. Phase 1: Foundation and authentication (6 to 9 focused days)

Follow the incremental repository layout in `PROJECT_STRUCTURE.md`. Create only the folders needed by each phase; do not build an empty full-tree scaffold.

Tasks:
- create the repository and frontend/backend applications;
- configure Docker Compose and PostgreSQL;
- add FastAPI health and readiness endpoints;
- add the SQLAlchemy base and Alembic;
- select and implement the authentication approach and the current-user dependency;
- define initial user, interview and question models;
- configure environment variables and secret handling;
- add linting, formatting and basic CI checks.

Acceptance criteria:
- frontend and backend run locally;
- database connection succeeds;
- migration upgrade works on a clean database;
- login works and a protected route rejects anonymous requests;
- API tests run in CI;
- `.env` and secrets are excluded from Git.

Current implementation status (24 November 2026): PostgreSQL models and migrations are in place. Cookie-based registration/login, protected identity, logout revocation, anonymous denial and local API startup pass focused checks. Ruff, pytest and a GitHub Actions workflow are in place; the remote CI workflow has not yet run from this workspace.

## 4. Phase 2: Voice interface (4 to 7 focused days)

Tasks:
- implement the `SpeechInput` and `SpeechOutput` interfaces with browser engines;
- build microphone permission, recognition restart, mute and end controls;
- check recognition and voice availability before the interview;
- build the transcript review screen and typed fallback;
- stop recognition while the interviewer speaks;
- implement session timeout and cleanup;
- persist answer events with raw and confirmed transcripts according to consent.

Acceptance criteria:
- unauthorized users cannot access another user's session;
- the voice loop works reliably in the supported browsers;
- unsupported browsers fall back to typed answers;
- retries do not duplicate answers;
- session duration is bounded.

Current implementation status (24 November 2026): the authenticated frontend now creates and starts owned sessions, persists raw and confirmed answer events, resumes the PostgreSQL-backed LangGraph and rejects another user's session. Duplicate event retries return the stored response. Answer submission rejects blank confirmed transcripts with a 422 validation error. The candidate can resume listening after a pause or recognition error, and the reviewed transcript is kept and extended. A pre-flight screen reports recognition and voice availability, discloses remote recognition audio and offers the typed fallback; a local "Terminer l'entretien" control stops the session. A read-only history page lists the account's own sessions with their questions and confirmed answers. A fake-provider API scenario covers ownership, idempotency, stored answers and history isolation without spending DeepSeek tokens. Backend tests are split into `tests/unit` (contracts) and `tests/integration` (PostgreSQL and app wiring); frontend component tests run with Vitest. The manual browser matrix remains to be completed.

## 5. Phase 3: Candidate context (4 to 6 focused days)
Tasks:
- implement an editable candidate profile;
- accept job description text;
- add CV upload validation and private storage;
- extract text from supported PDF documents;
- convert extracted text into a versioned structured profile (removing direct identifiers before any LLM call);
- allow the user to review and correct extracted fields;
- handle scanned or unreadable CVs gracefully.

Acceptance criteria:
- invalid files are rejected safely;
- extraction status is visible;
- the extracted profile can be corrected;
- the original CV is stored privately;
- deletion removes the file and derived data.

Current implementation status (24 November 2026): task 3.1 is implemented. `GET`/`PUT /profile` keep one profile per user with bounded headline, skills and experience fields; `POST`/`GET /job-descriptions` and `GET /job-descriptions/{id}` store bounded job descriptions with ownership checks. The `/profile` page edits both. CV upload, extraction and LLM analysis are not implemented yet.

CV upload status (24 November 2026): `POST /cv`, `GET /cv/{id}` and `DELETE /cv/{id}` store PDFs under the private `CV_STORAGE_DIR` (default `backend/private_uploads`, excluded from Git) with generated keys, extension and MIME checks, a 5 MB streaming cap and a `%PDF-` signature check. Deletion removes the row and the file.

CV extraction status (24 November 2026): `POST /cv/{id}/analyze` extracts text with `pypdf` (10 pages, 20 s timeout), scrubs e-mail, phone, URL, social, street and known-name patterns (year ranges are preserved), then calls DeepSeek once with `cv-extract-v1` and stores an `unverified` `cv_extractions` row. `POST /cv/{id}/confirm` copies the extracted fields into the profile and marks the extraction `confirmed`. PDFs without a text layer return `CV_TEXT_UNAVAILABLE` and are marked `needs_manual_entry` without calling the LLM. Scanned CVs still need OCR, which is out of scope.

## 6. Phase 4: Interview workflow (5 to 8 focused days)

Tasks:
- define the typed LangGraph state;
- implement context loading and job-description analysis;
- generate a bounded interview plan;
- implement the `InterviewerTurn` contract;
- implement candidate-answer interrupt and resume;
- implement follow-up limits and next-question routing;
- use PostgreSQL checkpointing;
- add idempotency and retry handling.

Acceptance criteria:
- the graph resumes with the same thread ID;
- restart does not lose the last durable state;
- follow-ups are bounded;
- the graph cannot exceed the configured question count;
- repeated answer events do not advance the graph twice.

Current implementation status (24 November 2026): the graph now plans the interview with one DeepSeek call (`plan_interview`), using the latest job description and a compact profile snapshot. The plan is truncated to `max_questions`, duplicate topics are dropped and a short plan is padded from the language question bank. Follow-ups are capped at one per question by code, and the session ends after the last planned question. Prompts live in `backend/app/workflows/prompts/*.txt` with a small builder. Unit tests cover the cap, truncation, padding and resume on the same thread. `POST /interviews/{id}/end` closes an active session idempotently and is wired to the frontend stop control. An integration test restarts the app between answers, fails one decision call with `LLM_UNAVAILABLE`, then retries the same `event_id` successfully without advancing twice. The background evaluation hook remains pending.

Phase 5 status (24 November 2026): rubrics are versioned data (`technical-practice-v1`, `behavioral-practice-v1`, `hr-practice-v1`, `situational-practice-v1`) with four qualitative levels and no numeric score. After `/answers` returns, a FastAPI background task evaluates the confirmed answer once per rubric version and stores `ok`, `unavailable` or `failed` without affecting the interview. `GET /interviews/{id}/evaluations` returns the stored dimensions. `GET /interviews/{id}/report` builds one report from stored evaluations, flags missing ones and rejects hiring or employability language; the history page shows it. `tools/eval_variance.py` measures per-dimension agreement with human labels and run-to-run spread; it prints the planned provider call count and requires `--yes` before spending tokens. A fake-provider test covers three answers.

Phase 6 status (24 November 2026): per-user daily session creation and per-session answer counts are capped from configuration (`MAX_SESSIONS_PER_DAY`, `MAX_ANSWERS_PER_SESSION`) and return `429` with `DAILY_SESSION_LIMIT` or `SESSION_ANSWER_LIMIT`. Question count, follow-ups and duration were already bounded. Consent records, deletion workflow, usage accounting and the admin page are still pending.

Deletion status (24 November 2026): `DELETE /interviews/{id}` and `DELETE /account` are idempotent. Relational rows cascade, LangGraph checkpoint rows are deleted per `thread_id`, and CV files are removed from private storage. Integration tests delete an interview (rows and checkpoints) and a full account (user, sessions, profiles, job descriptions, CV rows and files). The account page offers the deletion. Consent records, usage accounting and the admin page remain pending.

Usage accounting status (24 November 2026): every LLM attempt writes a `usage_records` row with provider, model, task, prompt version, attempt, token counts, latency, status, error code, price-schedule version and an estimated cost. No prompt, response, CV or transcript text is stored. `GET /usage` returns only the caller's figures. `GET /admin/llm/usage/summary` and `/requests` require the `admin` role, bound the date range to 90 days and paginate; the `/admin/llm` page displays them. Consent records remain pending.

Hardening follow-up (29 November 2026): an active interview can be resumed from the history page (`/?resume=<id>`); the detail endpoint returns the current turn and progress. A process-wide sliding-window limiter caps login, registration and session creation per minute (`AUTH_RATE_LIMIT_PER_MINUTE`, `SESSION_RATE_LIMIT_PER_MINUTE`) and returns `429 RATE_LIMITED`. It is per process, so a multi-worker deployment needs a shared store.

Local personal mode (29 November 2026): `LOCAL_NO_AUTH=true` in `.env` skips the login screen and uses one local account. It is refused when `APP_ENV` is not `development`, and the test suite forces real authentication so the login flow stays covered.

Languages (29 November 2026): sessions accept `en`, `fr`, `es` and `ar`. Each language has fallback questions for technical, HR and behavioural interviews, and the browser voice layer maps `es-ES` and `ar-MA`. Spanish and Arabic have not been validated with a test corpus or native-speaker review, so the roadmap rule for new languages still applies before relying on them.

Personal dashboard (29 November 2026): `/dashboard` shows the signed-in user's own usage from `usage_records` ? requests, tokens, estimated cost, average latency, success rate, per-period series and per-model totals ? with a period selector (today, 7, 30 days, all time). `GET /usage/dashboard?days=N` computes it per user; missing token or latency values stay null and costs are labelled as estimates.

Dashboard layout (29 November 2026): the page scrolls natively again (the scrollbar is no longer hidden), the header is sticky, the container uses up to 1400 px, the three charts share a responsive grid, and a recent-requests table is fed by `GET /usage/requests?days=N&limit=M`.

UI harmonisation (29 November 2026): every page now shares the dashboard's container scale (1180 px standard, 520/880 px for auth and job forms, 1400 px for the dashboard), the same card rhythm and a common page-title block. The history list uses a responsive card grid.

Consent status (24 November 2026): the notice is a versioned file (`backend/app/core/privacy_notice.txt`, DRAFT pending legal review) whose hash is the notice version. `GET`/`POST /consent` record the decision per purpose. Creating an interview or uploading a CV is blocked with `CONSENT_REQUIRED` until processing consent is granted for the current version; a new notice version requires consent again. Declining history retention deletes answer events, questions and checkpoints when the session completes. The interview screen shows the notice and the retention choice.

Logging and security status (24 November 2026): logs are JSON lines with a request id (`X-Request-ID` header); keys matching password, secret, token, key, cookie, transcript, prompt or CV, and `sk-` values, are redacted, and long values are truncated. Security tests enumerate every user-owned route and require authentication, verify cross-user reads return 404 and that responses contain no password hash, provider name or key. A log filter that inspects third-party records is not implemented.

## Project closure status (24 November 2026)

Implemented and verified locally: authentication and ownership, candidate profile, job descriptions, private CV upload with AI extraction and review, consent-gated interview start, AI-planned interview with bounded follow-ups, durable PostgreSQL checkpoints, restart recovery, idempotent answers, background evaluation, final report, history, usage limits, coordinated deletion, usage accounting with an administrator page, structured logging and security tests. Backend: 50 tests, Ruff and formatting clean, Alembic reports no pending model changes. Frontend: build and 2 component tests pass.

Known limits before any real-user launch:
- the privacy notice and the DeepSeek terms still need legal review;
- the browser matrix is only partly observed (see `BROWSER_MATRIX.md`);
- scanned CVs need OCR, which is out of scope;
- FastAPI Users is in maintenance mode and must be reassessed;
- the CI workflow has not run on a remote repository;
- `docs/TECH_STACK.md` mentions Tailwind while the UI uses plain CSS;
- the local database still holds the developer's own test account and sessions.## 7. Phase 5: Evaluation and report (5 to 7 focused days)

Tasks:
- define separate rubrics for technical, HR and behavioral answers;
- use qualitative levels and answer evidence;
- add reference concepts for selected technical questions;
- run evaluation as a background task after each turn;
- record rubric version, prompt version and model name;
- generate the final report after session completion;
- show limitations and invite candidate review.

Acceptance criteria:
- every feedback claim links to answer evidence or is marked as a suggestion;
- missing evidence is not treated as proof of incompetence;
- repeated-evaluation variance is measured;
- no accent, emotion, appearance or personality scoring;
- the final report is reproducible from stored inputs and rubric version as far as practical.

## 8. Phase 6: MVP hardening (5 to 8 focused days)

Tasks:
- add per-user and per-session rate limits;
- enforce maximum duration, question count and token budgets;
- add usage accounting and cost alerts;
- add an administrator-only LLM Observability page for tokens, estimated cost, latency, retries and errors;
- add retention and deletion workflows;
- add the privacy notice and consent records, naming the external providers;
- add structured logging and monitoring;
- test authorization, upload security and failure recovery.

Acceptance criteria:
- all user-owned routes enforce ownership;
- usage limits stop excessive sessions;
- administrators can inspect aggregate LLM usage and paginated request metadata, while candidates cannot see other users' usage;
- estimated costs use the price schedule version stored with each call and are labeled as estimates;
- dashboard and usage records contain no prompt or response text, CV content or full transcript;
- deletion covers database, files and graph checkpoints;
- logs do not contain secrets, CV contents or full transcripts by default;
- privacy and legal review is completed before real-user launch.

## 9. Phase 7: Optional upgrades (iterative)

Pick based on what the spike and user feedback show:

1. Server-side speech recognition if browser recognition is too unreliable.
2. A higher-quality synthesis engine if the default voices are too weak.
3. Modern Standard Arabic or other languages, each with a test corpus and human review before release.
4. A real-time voice provider if a budget exists and free-flowing conversation becomes a priority.

For each new language:
- build a representative consented test corpus;
- include multiple speakers, microphones and speaking styles;
- define transcription normalization rules and reference transcripts;
- calculate word error rate where appropriate;
- separately assess meaning preservation and answer-evaluation quality;
- run human review by fluent speakers;
- document unsupported cases.

## 10. Suggested calendar

| Period | Main focus |
|---|---|
| Week 1 | Phase 0 technical spike |
| Week 2 | Phase 1 foundation and authentication |
| Week 3 | Phase 2 voice interface |
| Week 4 | Phase 3 candidate context |
| Weeks 5 to 6 | Phase 4 interview workflow |
| Week 7 | Phase 5 evaluation and report |
| Week 8 | Phase 6 hardening |
| Week 9+ | Phase 7 upgrades and broader validation |

This is an aggressive prototype schedule for one developer, not a promise of production readiness. If the voice flow, evaluation quality or privacy work takes longer, extend the schedule rather than reducing the quality gates.

## 11. Backlog priority

### P0: required for a credible MVP
- Voice loop proof of concept in English and French.
- Authentication and ownership checks.
- Answer boundary with transcript review and idempotency.
- Durable graph state.
- Session and token limits.
- Evidence-based report.
- Basic privacy and deletion controls.

### P1: after MVP
- Robust CV extraction.
- Session history and report export.
- Reference answer library.
- Better speech quality.
- Additional languages.

### P2: only after validation
- pgvector retrieval.
- Real-time voice provider.
- Additional LLM providers.
- Fully local or offline model option.
- Multi-tenant organization features.

## 12. Definition of done

A feature is done only when:
- its acceptance criteria pass;
- automated tests cover core behavior;
- errors and retries are handled;
- authorization and privacy are reviewed;
- documentation is updated;
- no secrets or personal data are accidentally committed.
