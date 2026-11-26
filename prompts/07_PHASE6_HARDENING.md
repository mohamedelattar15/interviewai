# 07: Phase 6, MVP Hardening

Goal: limits, usage accounting, consent, deletion and security tests, so the app is safe to put in front of real users. Legal and privacy review by a qualified person is still required before launch; these prompts only build the engineering controls.

Design references: `docs/SECURITY_AND_PRIVACY.md` (all), `docs/LLM_AND_COST.md` §5, `docs/DATABASE_DESIGN.md` §5 and §7, `docs/DEVELOPMENT_ROADMAP.md` §8.

---

## Task 6.1: Rate limits and quotas

```text
TASK 6.1: Limits
READ ONLY: docs/LLM_AND_COST.md §5, docs/SECURITY_AND_PRIVACY.md §5, backend/app/core/
GOAL: Enforce the abuse and cost controls in code.
IN SCOPE:
- Per-user daily session limit; per-IP and per-user rate limit on session creation and auth endpoints.
- Server-side caps: questions per session, follow-ups per question, LLM calls per session, max_tokens per call, input length limits for answers.
- Global operator daily/monthly spend ceilings; atomically reserve a conservative per-call maximum before concurrent calls and reconcile against reported usage afterwards. Reject new paid calls with a recoverable error after the ceiling is reached. Alerts alone are not enforcement.
- All values from configuration with safe defaults.
OUT OF SCOPE: billing, plans, admin UI.
CONSTRAINTS: Start with an in-process or database-backed limiter. Add Redis only if I approve it in writing.
DONE WHEN: Tests: each cap triggers the standard error code; defaults are documented in .env.example.
```

## Task 6.2: Usage accounting and LLM Observability page

```text
TASK 6.2: Usage accounting and LLM Observability page
READ ONLY: docs/DATABASE_DESIGN.md §2 (usage_records), docs/LLM_AND_COST.md §6-§7, docs/API_DESIGN.md §9, backend/app/services/llm/
GOAL: Record privacy-minimized operational metrics for every LLM attempt and provide an administrator-only dashboard.
IN SCOPE:
- Table and migration; record provider, model, task, language, prompt_version, opaque request_id, attempt, start/duration, status/error category, provider-reported token counts (including cached tokens when available), price_schedule_version and estimated_cost.
- Store no prompt, response, CV content or transcript text in usage rows or ordinary logs. Unknown usage remains null; do not guess.
- Configured dated price schedule, not prices hard-coded in application logic; cost is labeled as an estimate.
- Candidate GET /usage returns only the current user's data.
- Admin-only GET /admin/llm/usage/summary and paginated/filterable GET /admin/llm/usage/requests.
- Administrator role field/migration and a secure operator-only bootstrap process; public registration cannot assign or change roles.
- Admin page showing calls, tokens, estimated cost, p50/p95 latency, answer-to-next-turn latency, retries, failures and status; filters by date, model, task, language and status.
- Bounded date range and pagination; audit detailed admin access; backend quotas remain enforced independently of the dashboard.
OUT OF SCOPE: billing, API-key editor, prompt/response viewer, live model switching.
CONSTRAINTS: Protect all admin endpoints with an explicit administrator role. Never expose provider credentials or request content.
DONE WHEN: Tests cover success and retry rows, cost math by price-schedule version, missing provider usage, candidate data isolation, admin authorization, pagination/filter bounds, and redaction. Dashboard aggregates agree with stored usage rows.
```

## Task 6.3: Consent and notices

```text
TASK 6.3: Consent
READ ONLY: docs/SECURITY_AND_PRIVACY.md §2-§3, docs/DATABASE_DESIGN.md §2 (consent_records)
GOAL: Informed choice recorded before processing starts.
IN SCOPE:
- consent_records table and endpoints; versioned notice text stored as a file in the repository.
- The notice names every external provider (DeepSeek, browser speech recognition) and explains retention.
- Interview start and CV upload are blocked until the required consent exists for the current notice version.
- Separate, optional consent for retaining session history (transcripts, evaluations and report). Without it, data may be held in the database/checkpoint only as needed to run the active session, then session content and checkpoints are deleted at completion; no history/report is available afterwards. Keep minimal non-content usage accounting only under its disclosed purpose and retention rule.
OUT OF SCOPE: legal text drafting (I will supply it), cookie banners.
CONSTRAINTS: Use placeholder notice text clearly marked "DRAFT, REQUIRES LEGAL REVIEW".
DONE WHEN: Tests: no required processing consent -> blocked; new notice version -> consent required again; history retention declined -> no session transcript/evaluation/report content or answer-bearing checkpoint remains after completion, while the interview can resume before completion.
```

## Task 6.4: Deletion workflow

```text
TASK 6.4: Delete my data
READ ONLY: docs/DATABASE_DESIGN.md §5 and §7, docs/SECURITY_AND_PRIVACY.md §3
GOAL: A tested way to delete an interview and an entire account, covering every place data lives.
IN SCOPE:
- DELETE /interviews/{id} and DELETE /account; deletion_requests table tracking status.
- Removes: relational rows, CV files, extraction JSON, evaluations, reports, per-call usage rows linked to the user/session, and LangGraph checkpoints for the user's threads. Retain only genuinely anonymized aggregates if the retention policy allows them; remove request IDs and joinable identifiers.
- A function listing every table/location that stores user data; the test fails if a new table with user_id is not covered.
OUT OF SCOPE: backups purge procedure (document it in docs/ instead), external provider deletion (document it).
CONSTRAINTS: Deletion is idempotent and resumable. Stop and ask before changing any foreign-key behavior.
DONE WHEN: Test creates a full user dataset, deletes the account, and asserts zero rows and zero files remain, including checkpoint tables.
```

## Task 6.5: Logging hygiene and security tests

```text
TASK 6.5: Security test suite
READ ONLY: docs/EVALUATION_AND_TESTING.md §8 "Security tests", docs/SECURITY_AND_PRIVACY.md §4
GOAL: Automated checks for the known risks.
IN SCOPE:
- Structured logging with request id and pseudonymous session id; a log filter that redacts keys and long text fields.
- Tests: cross-user access on every user-owned route (generate the route list from the app, do not hand-maintain it); malformed and oversized uploads; prompt-injection text in a CV and in a transcript does not change schema or behavior; secrets never appear in captured logs or responses.
OUT OF SCOPE: penetration testing tools, WAF.
DONE WHEN: Suite is part of CI and fails if a new user-owned route lacks an ownership test.
```

## Launch checklist

Work through `docs/SECURITY_AND_PRIVACY.md` §8. In particular, before real users: privacy notice reviewed by a qualified person, DeepSeek terms and data handling reviewed, cross-border transfer requirements reviewed, and the browser speech-recognition disclosure shown.
