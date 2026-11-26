# InterviewAI: Database Design

This is a proposed logical data model. It is not a finalized physical schema. SQLAlchemy models and Alembic migrations must define exact types, constraints, indexes, ownership rules and deletion behavior.

## 1. Design principles

- PostgreSQL is the source of truth for application data.
- Every user-owned record has an explicit ownership path.
- Keep file bytes outside relational rows; store private object references and metadata.
- Store structured CV extraction separately from the original file.
- Separate answer events from evaluations.
- Make answer submission idempotent.
- Store graph checkpoints using a compatible PostgreSQL checkpointer.
- Store no audio.
- Apply retention and deletion rules consistently across database, object storage, logs and checkpoints.

## 2. Core entities

| Entity | Purpose | Important fields |
|---|---|---|
| `users` | Application identity and access role | id, email, password_hash or auth_subject, role, created_at |
| `access_tokens` | Revocable browser sessions for local authentication | token, user_id, created_at |
| `candidate_profiles` | Editable candidate information (one per user) | id, user_id (unique), headline, skills_json, experience_json |
| `cv_documents` | CV file metadata | id, user_id, storage_key, file_name, mime_type, checksum, status |
| `cv_extractions` | Parsed CV result | id, cv_document_id, schema_version, extracted_profile_json, review_status |
| `job_descriptions` | Target role context | id, user_id, title, company_optional, description_text |
| `interview_sessions` | Interview configuration and lifecycle | id, user_id, job_description_id, status, language, type, difficulty, max_questions, duration_limit_seconds, thread_id |
| `interview_questions` | Planned and delivered questions | id, session_id, sequence_no, question_type, prompt, parent_question_id |
| `answer_events` | Completed answers | id, session_id, question_id, event_key, transcript_raw, transcript_confirmed, input_method, started_at, completed_at |
| `answer_evaluations` | Feedback for an answer | id, answer_event_id, rubric_version, prompt_version, model_name, levels_json, evidence_json, status |
| `interview_reports` | Final summary | id, session_id, report_json, created_at |
| `consent_records` | Notice and consent versions | id, user_id, purpose, notice_version, decision, recorded_at |
| `usage_records` | Per-call LLM usage and operational metrics | id, user_id_nullable, session_id_nullable, request_id, provider, model_name, task, language_nullable, prompt_version, attempt, input_tokens_nullable, output_tokens_nullable, cached_input_tokens_nullable, latency_ms_nullable, status, error_code_nullable, price_schedule_version, estimated_cost_nullable, created_at |
| `deletion_requests` | Track deletion workflow | id, user_id, status, requested_at, completed_at |

`input_method` is `speech` or `typed`. `transcript_raw` is what the recognizer produced; `transcript_confirmed` is what the candidate approved after editing. Evaluation uses `transcript_confirmed`.

## 3. Relationships

```mermaid
erDiagram
    USERS ||--o| CANDIDATE_PROFILES : owns
    USERS ||--o{ CV_DOCUMENTS : uploads
    CV_DOCUMENTS ||--o| CV_EXTRACTIONS : produces
    USERS ||--o{ JOB_DESCRIPTIONS : creates
    USERS ||--o{ INTERVIEW_SESSIONS : starts
    JOB_DESCRIPTIONS ||--o{ INTERVIEW_SESSIONS : contextualizes
    INTERVIEW_SESSIONS ||--o{ INTERVIEW_QUESTIONS : contains
    INTERVIEW_QUESTIONS ||--o{ ANSWER_EVENTS : receives
    ANSWER_EVENTS ||--o{ ANSWER_EVALUATIONS : evaluated_by
    INTERVIEW_SESSIONS ||--o| INTERVIEW_REPORTS : produces
    USERS ||--o{ CONSENT_RECORDS : records
    INTERVIEW_SESSIONS ||--o{ USAGE_RECORDS : accounts
```

An answer can have several evaluations over time (for example after a rubric version change), but only one per rubric version (see constraints).

## 4. Constraints and indexes to consider

- `users.email` unique when email/password authentication is selected.
- `access_tokens.user_id` references `users.id` with `ON DELETE CASCADE`; logout deletes the active token.
- `candidate_profiles.user_id` unique (one profile per user in the MVP).
- `cv_documents.user_id` indexed.
- `interview_sessions(user_id, created_at)` composite index for history.
- `interview_questions(session_id, sequence_no)` unique.
- `answer_events(session_id, event_key)` unique to prevent duplicate submissions.
- `answer_evaluations(answer_event_id, rubric_version)` unique.
- `usage_records(session_id)` indexed.
- On user/session deletion, delete linked request-level usage rows; retain only separately aggregated, irreversibly anonymized metrics if the retention policy permits it. Removing foreign keys alone may leave request IDs or pseudonymous links that can still identify an account.
- `usage_records(created_at, provider, model_name, task, status)` indexed only as needed by observed admin dashboard queries; consider time-based partitioning only if volume requires it.
- `usage_records.request_id` unique to prevent duplicate metric rows for the same provider attempt.
- Foreign keys use explicit `ON DELETE` behavior.
- Add indexes to common filters such as `status`, `session_id`, `user_id` and timestamps.
- Avoid indexing every JSON field; index only fields used by real queries.

## 5. Deletion policy

Define and test deletion semantics before real user data is stored.

Suggested policy:

- Deleting a user starts a coordinated deletion workflow.
- Delete or anonymize dependent relational records according to the documented retention policy.
- Delete original CV files and derived extraction artifacts.
- Delete transcripts and evaluations when required by the user's request.
- Delete associated graph checkpoints and cached artifacts.
- Preserve only legally required minimal audit evidence, if applicable, and document why.

Do not assume a database cascade deletes files or data held by external providers.

## 6. CV and transcript storage

- Validate file size, MIME type and extension.
- Store files in private storage, never a public static directory. For local development, use a private directory outside the web roots; decide the hosted storage service before deployment.
- Parse files in a bounded process.
- Store extracted fields as versioned structured JSON and allow candidate correction.
- Treat transcripts as personal data.
- Usage rows must not contain prompts, responses, CV text or full transcripts. Keep pseudonymous references only when needed for quota enforcement, candidate usage display or support, and define retention for those references.
- A nullable session/user link may be needed for pre-session calls and operational aggregate metrics; enforce administrator-only access to request-level usage.
- Do not store audio.
- Avoid placing CV contents or full transcripts in application logs.
- If a candidate declines session-history retention, answer and checkpoint content may be persisted only while the session is active for recovery. On completion, purge answer events, evaluations, report and answer-bearing checkpoints; keep no session history. Disclose and separately retain only non-content usage metadata under its own policy.

## 7. Graph checkpoint storage

Use the PostgreSQL checkpointer supported by the selected LangGraph version. Keep the graph `thread_id` linked to the interview session through a controlled mapping. Restrict access to checkpoint tables and apply deletion and retention rules to them.

Checkpoints contain the candidate profile snapshot and answers, so they count as personal data.

## 8. Migration checklist

For every Alembic migration:

1. Add or change columns and constraints.
2. Add indexes based on query needs.
3. Define nullability and defaults.
4. Define foreign-key deletion behavior.
5. Consider existing data and rollback safety.
6. Test upgrade from the previous schema.
7. Test downgrade where feasible.
8. Verify deletion and ownership behavior.

## References

- [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
- [SQLAlchemy ORM](https://docs.sqlalchemy.org/en/20/orm/)
- [Alembic migrations](https://alembic.sqlalchemy.org/en/latest/)
- [LangGraph checkpointing](https://langchain-ai.github.io/langgraph/reference/checkpoints/)
