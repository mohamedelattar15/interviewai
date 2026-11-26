# InterviewAI: System Architecture

## 1. Architectural goals

- Separate audio handling from interview decision logic.
- Keep credentials, authorization and cost controls on the backend.
- Persist enough state to recover an interrupted interview.
- Make each AI-generated evaluation traceable to the candidate's answer.
- Keep the first deployment simple: one frontend, one backend and one PostgreSQL database.
- Keep the voice and LLM providers replaceable.

## 2. Logical component view

```mermaid
flowchart TB
    USER[Candidate]
    WEB[Next.js application]
    VOICE[Browser speech APIs]
    API[FastAPI application]
    GRAPH[LangGraph workflow]
    LLM[DeepSeek API]
    DB[(PostgreSQL)]
    FILES[Private file storage]
    ADMIN[Administrator]
    OPS[LLM observability page]

    USER --> WEB
    WEB <--> VOICE
    WEB <-->|HTTPS| API
    API --> GRAPH
    GRAPH --> LLM
    GRAPH <--> DB
    API <--> DB
    API --> FILES
    ADMIN --> OPS
    OPS -->|admin-only API| API
```

## 3. Responsibilities

### Browser

- presents the interface;
- requests microphone permission;
- runs speech recognition and speech synthesis behind provider interfaces;
- lets the candidate review and edit the transcript;
- sends authenticated application commands;
- does not decide the next question or calculate final scores.

### FastAPI

- authenticates the user and checks session ownership;
- validates answer events and enforces idempotency;
- invokes and resumes LangGraph;
- persists records and usage;
- applies session duration, question and token limits;
- schedules background evaluation.
- records per-call operational usage metadata without logging prompt or response content.

### LangGraph

- builds the interview plan;
- tracks the current question and completed answers;
- decides follow-up versus next question and returns a structured interviewer turn;
- generates the final report.

### DeepSeek

- generates structured JSON for planning, decisions, evaluations and reports;
- has no access to the database, files or user identity.

### PostgreSQL

- is the durable source of truth for application records;
- stores LangGraph checkpoints through a compatible PostgreSQL checkpointer;
- stores structured session and evaluation data.

## 4. One interview lifecycle

```mermaid
sequenceDiagram
    participant U as Candidate
    participant W as Next.js (browser voice)
    participant A as FastAPI
    participant G as LangGraph
    participant L as DeepSeek
    participant D as PostgreSQL

    U->>W: Configure interview
    W->>A: Create interview
    A->>D: Save session and consent state
    W->>A: Start interview
    A->>G: Build plan
    G->>L: Plan request (JSON)
    L-->>G: Plan
    G->>D: Checkpoint plan
    G-->>A: First interviewer turn
    A-->>W: Turn (text)
    W->>U: Read question aloud
    U->>W: Speak answer
    W->>U: Show transcript for review
    U->>W: Confirm (Done)
    W->>A: Submit answer event
    A->>D: Persist answer event
    A->>G: Resume graph with answer
    G->>L: Decision request (short JSON)
    L-->>G: Follow-up or next
    G->>D: Checkpoint state
    G-->>A: Next interviewer turn
    A-->>W: Turn (text)
    A-)L: Background: evaluate answer
    A-)D: Save evaluation
    U->>W: End or last question reached
    W->>A: End session
    A->>G: Finalize report
    G->>L: Report request
    G->>D: Save report
    A-->>W: Report
```

## 5. Critical design decision: answer boundary

The candidate marks the end of an answer with a **Done** button after reviewing the transcript. This is the most reliable boundary for the MVP. Automatic end-of-speech detection can be added later, but it must not submit text the candidate has not had a chance to review.

At the boundary:

1. the browser sends the raw and confirmed transcript with a client-generated `event_id`;
2. the backend verifies session ownership, active status and that the question belongs to the session;
3. the answer is persisted;
4. the LangGraph workflow resumes on the same thread;
5. one short decision call returns the next interviewer turn;
6. the turn is returned to the browser, which speaks it.

The follow-up decision is on the candidate's critical path, so it uses one small model call with a bounded output. Evaluation of the same answer runs afterwards in the background and does not delay the next question. Final report generation runs when the session ends.

## 6. Interviewer turn contract

LangGraph never sends audio or calls the browser. It returns a structured `InterviewerTurn` that FastAPI validates, persists and returns to the client:

```json
{
  "turn_id": "uuid",
  "question_id": "uuid",
  "kind": "follow_up",
  "text": "Could you explain how you would handle missing values?",
  "language": "en"
}
```

`kind` is one of `opening`, `question`, `follow_up` or `closing`.

## 7. Failure and recovery

- If the browser disconnects, retain the last durable session state and allow the candidate to resume.
- If the LLM call fails or returns invalid JSON, retry a bounded number of times, then return a recoverable error and keep the last checkpoint.
- If graph execution fails, preserve the last checkpoint and return a recoverable application error.
- Make answer submission idempotent using the client-generated `event_id`.
- Never advance the question index twice for a retried answer event.
- If speech recognition is unavailable or produces an empty transcript, offer typed input or ask the candidate to repeat.
- If background evaluation fails, mark the evaluation as unavailable and retry later; do not block the interview.

## 8. Latency tracking

Record these timestamps per answer so that latency can be located rather than guessed:

- `answer_submitted_at` (server receive time)
- `graph_started_at`
- `llm_decision_completed_at`
- `turn_returned_at`
- `speech_started_at` (reported by the client)

Store LLM call duration, provider-reported token usage, task, model, attempt and status on the usage record. The administrator-only LLM Observability page aggregates calls, input/output/cached tokens, estimated cost, p50/p95 latency and error/retry rates. Keep request content out of the metrics store. The dashboard reports performance; backend limits remain the enforcement mechanism.

## 9. Deployment shape

### Local development

- Next.js frontend on port 3000.
- FastAPI backend on port 8000.
- PostgreSQL on port 5432.
- External DeepSeek API connection.

### First hosted deployment

Keep the same logical architecture. Add managed secrets, TLS, backups, monitoring, rate limits and private file storage. Do not introduce microservices until scaling or operational evidence requires them.

The LLM Observability page is part of MVP operations. Protect its API with an administrator role; candidate usage views must remain scoped to the current user. Use bounded date filters and pagination for request-level details.
