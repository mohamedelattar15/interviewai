# InterviewAI: Proposed API Design

The endpoints below are a starting contract. Request and response models should be implemented with Pydantic and versioned under `/api/v1`.

## 1. API conventions

- Base path: `/api/v1`.
- JSON for ordinary requests and responses.
- Multipart upload for CV files.
- ISO 8601 UTC timestamps.
- UUID identifiers.
- Consistent error response structure.
- Authentication required for user-owned resources.
- Verify resource ownership on every read, update, delete and session action.
- Never return provider credentials.

Example error:

```json
{
  "error": {
    "code": "SESSION_NOT_FOUND",
    "message": "The requested interview session was not found.",
    "request_id": "req_example"
  }
}
```

## 2. Authentication

Proposed endpoints (the final choice depends on whether authentication is implemented locally or through an identity provider):

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account, if local auth is selected |
| POST | `/auth/login` | Authenticate, if local auth is selected |
| GET | `/auth/me` | Return the authenticated identity |
| POST | `/auth/refresh` | Refresh session, if a refresh-token design is selected |
| POST | `/auth/logout` | Revoke current session |

The Phase 1 implementation uses cookie-based database tokens; it does not expose a refresh endpoint. See `AUTHENTICATION.md` for the selected route paths and cookie behavior.

Do not build custom password handling casually. Use a well-reviewed authentication approach, secure password hashing, short-lived access tokens, refresh-token rotation or revocation, and secure cookie settings where applicable.

**Authentication is implemented before any interview endpoint** (Phase 1), because every session endpoint depends on ownership checks.

## 3. Candidate context

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/profile` | Retrieve candidate profile |
| PUT | `/profile` | Update candidate profile |
| POST | `/cv` | Upload a CV |
| GET | `/cv/{cv_id}` | Retrieve CV processing status and metadata |
| DELETE | `/cv/{cv_id}` | Delete CV and derived data according to policy |
| POST | `/job-descriptions` | Create a target job description |
| GET | `/job-descriptions/{job_id}` | Retrieve a job description |

## 4. Interview sessions

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/interviews` | Create a configured interview; requires the current user |
| GET | `/interviews` | List the current user's sessions |
| GET | `/interviews/{interview_id}` | Get session details |
| POST | `/interviews/{interview_id}/start` | Build the plan and return the first interviewer turn; verifies ownership |
| POST | `/interviews/{interview_id}/answers` | Persist one confirmed answer and receive the next turn; verifies ownership and event idempotency |
| GET | `/interviews/{interview_id}` | Session details: configuration, status and stored questions |
| POST | `/interviews/{interview_id}/end` | End the session and request report generation |
| GET | `/interviews/{interview_id}/report` | Retrieve the final report |
| DELETE | `/interviews/{interview_id}` | Delete session data according to policy |

There is a **single** answer endpoint. Resuming the LangGraph thread is an internal step of `/answers`, not a separate public endpoint.

## 5. Example create-interview request

```json
{
  "job_description_id": "2c74a3f0-cc6b-4e91-a5c3-a7c0c3d90000",
  "language": "en",
  "interview_type": "technical",
  "difficulty": "intermediate",
  "max_questions": 8,
  "duration_limit_seconds": 1800
}
```

`language` accepts `en` or `fr` in the MVP.

Example response:

```json
{
  "id": "4eae5d1e-1c6e-4c9c-9f1d-1db2d5d00000",
  "status": "created",
  "language": "en",
  "interview_type": "technical",
  "difficulty": "intermediate",
  "max_questions": 8,
  "duration_limit_seconds": 1800,
  "created_at": "2026-11-07T12:00:00Z"
}
```

## 6. Example start response

```json
{
  "interview_id": "4eae5d1e-1c6e-4c9c-9f1d-1db2d5d00000",
  "status": "active",
  "turn": {
    "turn_id": "7a1b6c52-0f2e-4a0e-9d36-6f0000000001",
    "question_id": "9d0d9f61-c7c4-4f8a-8f2b-22f7d9000000",
    "kind": "opening",
    "text": "Thanks for joining. Let's start with a project you are proud of.",
    "language": "en"
  },
  "progress": { "question_index": 1, "max_questions": 8 }
}
```

The browser reads `turn.text` aloud with speech synthesis.

## 7. Example answer request and response

Request:

```json
{
  "event_id": "0e1f42c8-b32e-4bb2-8c52-9d4d2c000000",
  "question_id": "9d0d9f61-c7c4-4f8a-8f2b-22f7d9000000",
  "transcript_raw": "i would first inspect the input data",
  "transcript_confirmed": "I would first inspect the input data and check for missing values.",
  "input_method": "speech",
  "started_at": "2026-11-07T12:03:00Z",
  "completed_at": "2026-11-07T12:03:42Z"
}
```

The backend verifies that the question belongs to the session, that the session is active and within its limits, and that `event_id` has not already been processed. Submitting the same `event_id` again returns the same response and does not advance the interview.

Response:

```json
{
  "accepted": true,
  "interview_id": "4eae5d1e-1c6e-4c9c-9f1d-1db2d5d00000",
  "status": "active",
  "turn": {
    "turn_id": "7a1b6c52-0f2e-4a0e-9d36-6f0000000002",
    "question_id": "9d0d9f61-c7c4-4f8a-8f2b-22f7d9000001",
    "kind": "follow_up",
    "text": "How would you handle duplicated records?",
    "language": "en"
  },
  "progress": { "question_index": 1, "max_questions": 8 }
}
```

When the interview is finished, `turn.kind` is `closing` and the client calls `/end`.

## 8. Example evaluation (inside the report)

Use qualitative levels rather than presenting an uncalibrated 0 to 100 score as scientific measurement.

```json
{
  "answer_event_id": "0e1f42c8-b32e-4bb2-8c52-9d4d2c000000",
  "rubric_version": "technical-practice-v1",
  "dimensions": [
    {
      "name": "technical_correctness",
      "level": "partially_demonstrated",
      "evidence": ["Identified the need to validate the input data."],
      "improvement": "Explain how you would handle missing and duplicated records."
    },
    {
      "name": "structure",
      "level": "solid",
      "evidence": ["Presented the steps in a logical order."],
      "improvement": null
    }
  ],
  "limitations": [
    "Feedback is AI-generated and may be incomplete.",
    "Based on the transcript confirmed by the candidate."
  ]
}
```

Levels are `not_demonstrated`, `partially_demonstrated`, `solid` and `strong`. Dimension names for the technical rubric are `technical_correctness`, `relevance`, `completeness`, `reasoning` and `structure`.

## 9. Operational endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Process health |
| GET | `/ready` | Dependency readiness (database; LLM reachability optional) |
| GET | `/usage` | Current user's usage summary |
| GET | `/admin/llm/usage/summary` | Administrator-only aggregate token, cost, latency and reliability metrics |
| GET | `/admin/llm/usage/requests` | Administrator-only paginated request metadata with filters; never returns prompt/response content |

Health endpoints must not reveal secrets, stack traces or internal infrastructure details.

Admin LLM usage endpoints require an explicit administrator role, bounded date ranges, pagination and audit logging. Candidate `/usage` must return only the authenticated user's own records. Cost values are estimates based on the dated price schedule recorded with each call, not billing statements. Never expose provider credentials or request content.

## 10. API implementation order

1. Health and readiness.
2. Authentication and current-user dependency.
3. Profile and job description.
4. Interview creation and retrieval.
5. Start and answer endpoints (the loop validated in Phase 0).
6. End session and report.
7. Deletion and usage endpoints.

## References

- [FastAPI request bodies](https://fastapi.tiangolo.com/tutorial/body/)
- [Pydantic models](https://docs.pydantic.dev/latest/concepts/models/)
