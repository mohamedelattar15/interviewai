# InterviewAI: Technology Stack

This document explains the proposed stack, the responsibility of each component and the reason for selecting it. Versions should be pinned and reviewed during implementation rather than copied blindly from examples.

## 1. Stack overview

| Layer | Selected technology | Responsibility |
|---|---|---|
| Frontend | Next.js + TypeScript | Application routes, forms, interview UI and reports |
| Styling | Tailwind CSS | Consistent responsive interface |
| Voice input | Browser Web Speech API (`SpeechRecognition`) | Speech-to-text in the browser |
| Voice output | Browser Web Speech API (`speechSynthesis`) | Reading questions aloud |
| Backend API | Python + FastAPI | Authentication, validation, business logic and orchestration |
| Authentication | FastAPI Users + SQLAlchemy database strategy | Local accounts, secure password hashing, HttpOnly cookie transport and revocable database sessions |
| API schemas | Pydantic | Validate input/output contracts |
| LLM provider | DeepSeek API | Plan, decision, evaluation and report generation |
| Workflow engine | LangGraph | Stateful interview plan, pause/resume and progression |
| ORM | SQLAlchemy | Python persistence models and database access |
| Migrations | Alembic | Versioned schema changes |
| Database | PostgreSQL | Durable application data and graph checkpoints |
| Vector search | pgvector (optional) | Only if a tested feature needs it |
| Local services | Docker Compose | Repeatable developer environment |
| Backend tests | pytest | Unit and integration tests |
| Frontend tests | Vitest/Testing Library and Playwright | Component and browser workflow tests |

## 2. Frontend: Next.js and TypeScript

**Why:** Next.js provides a structured React application with routing and production build tooling. TypeScript helps catch contract and state errors before runtime.

Responsibilities:

- onboarding and session setup;
- CV and job-description input;
- microphone permission and device state;
- speech recognition and synthesis through a provider interface;
- transcript review and confirmation;
- typed-answer fallback;
- browser capability check (recognition and a voice for the chosen language);
- report and session-history screens;
- API client and typed response models.

The browser never contains the DeepSeek API key.

Official docs: [Next.js](https://nextjs.org/docs), [TypeScript](https://www.typescriptlang.org/docs/).

## 3. Voice: browser speech APIs

The MVP uses the browser's built-in speech features so that voice costs nothing in API fees.

Known limits to design around:

- Recognition support is uneven across browsers. Chrome and Edge are the primary targets; others may not work.
- In some browsers, recognition audio is sent to a remote service operated by the browser vendor. The privacy notice must say so.
- Recognition may stop on silence or after a time limit. The interface must restart it and keep the partial transcript.
- Available synthetic voices depend on the operating system and language. Check that a voice exists for the selected language before starting.
- Accuracy varies by accent, microphone and noise. Always let the candidate edit the transcript.

Keep all speech code behind two small interfaces (`SpeechInput`, `SpeechOutput`) so a server-side recognizer or a different synthesis engine can replace the browser implementation later. See `VOICE_AND_LANGGRAPH.md`.

Official docs: [MDN Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API).

## 4. Backend: Python and FastAPI

FastAPI is the application boundary between the browser, database and AI services.

Responsibilities:

- authentication and authorization;
- validate requests and enforce ownership;
- create and close interview sessions;
- accept validated answer events;
- invoke and resume LangGraph;
- call the LLM provider through a service interface;
- enforce duration, question and token limits;
- persist data and provide reports;
- expose health and readiness endpoints.

FastAPI uses Pydantic models for request and response validation. Keep route handlers thin; place business logic in services.

Official docs: [FastAPI](https://fastapi.tiangolo.com/), [Pydantic](https://docs.pydantic.dev/).

## 5. LLM: DeepSeek

DeepSeek provides all text intelligence. The API follows an OpenAI-compatible format, so it can be called through a standard OpenAI-style client by changing the base URL and key.

Selected usage (verify names and prices on the official page before use):

- a fast, low-cost model for planning, follow-up decisions and answer evaluation;
- the same or a stronger model for the final report if quality requires it.

Rules:

- Keep the provider behind an `LLMProvider` interface so it can be replaced.
- Request JSON output and validate every response with Pydantic. The JSON mode needs a prompt that mentions JSON and shows the expected shape, and it can occasionally return empty content, so add a bounded retry.
- Set `max_tokens` on every call to avoid truncated JSON and runaway cost.
- Do not enable extended reasoning on the follow-up decision path, because the candidate is waiting.
- Pin model names in configuration, not in code.

See `LLM_AND_COST.md` for roles, cost estimates and limits.

Official docs: [DeepSeek API](https://api-docs.deepseek.com/).

## 6. Workflow orchestration: LangGraph

LangGraph owns structured interview logic. It does not handle audio and does not send messages to the browser.

Responsibilities:

- analyze the job description and candidate profile;
- build a bounded interview plan;
- receive a completed answer;
- decide whether a follow-up is needed and produce the next interviewer turn;
- generate the final report;
- checkpoint the interview state.

A human answer is an external input. LangGraph's `interrupt()` with a persistent checkpointer pauses the graph and `Command(resume=...)` continues it. The same thread identifier must be used when resuming.

Use PostgreSQL-backed checkpointing for the application path. Use an in-memory saver only for isolated tests. Do not maintain separate SQLite and PostgreSQL persistence paths.

Official docs:
- [LangGraph overview](https://reference.langchain.com/python/langgraph/overview)
- [Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts)
- [Checkpointing](https://langchain-ai.github.io/langgraph/reference/checkpoints/)

## 7. Database: PostgreSQL, SQLAlchemy and Alembic

PostgreSQL stores durable application records:

- users and authentication identities;
- candidate profiles;
- uploaded CV metadata and extracted structured fields;
- job descriptions;
- interview sessions and configuration;
- planned questions;
- answer events (raw and confirmed transcript);
- answer evaluations;
- final reports;
- consent, retention and deletion records;
- usage and cost accounting.

SQLAlchemy defines the Python models. Alembic tracks schema evolution. Add foreign keys, unique constraints, indexes and explicit deletion policies in migrations.

Official docs: [PostgreSQL](https://www.postgresql.org/docs/), [SQLAlchemy](https://docs.sqlalchemy.org/), [Alembic](https://alembic.sqlalchemy.org/).

## 8. Optional pgvector

Do not add vector search merely because the application uses AI. The first MVP can use structured prompts and curated question banks.

Add pgvector only when a tested feature needs semantic retrieval, for example finding relevant reference material from a curated, licensed question/answer collection.

Official docs: [pgvector](https://github.com/pgvector/pgvector).

## 9. Local-first development

Docker Compose runs PostgreSQL and supporting services locally. The application runs directly on the host during development or in containers later.

**Local-first is not offline:** the LLM is a hosted service and browser speech recognition may use a remote service. A fully offline mode would require local speech recognition, speech synthesis and language models, with a separate quality evaluation.

Official docs: [Docker Compose](https://docs.docker.com/compose/).

## 10. Proposed backend dependencies

Pin tested versions in a lock file or constraints file. Candidate packages:

```text
fastapi
uvicorn[standard]
pydantic
pydantic-settings
sqlalchemy
asyncpg
alembic
langgraph
langgraph-checkpoint-postgres
openai            # used as an OpenAI-compatible client for DeepSeek
python-multipart
pytest
httpx
```

Add a PDF parsing library after selecting and testing the CV extraction approach. Authentication choice and its maintenance-mode trade-off are recorded in `AUTHENTICATION.md`.

## 11. Planned upgrades (not in the MVP)

| Need | Candidate approach |
|---|---|
| Better recognition quality or browser independence | Server-side recognizer such as faster-whisper (needs upload of short audio chunks and more compute) |
| More natural voices | A local synthesis engine such as Piper, or a paid provider |
| Free-flowing conversation with interruption | A real-time voice provider such as OpenAI Realtime (paid) |
| Additional languages | Language-specific test corpus first, then enable |

Evaluate each upgrade for cost, latency and privacy before adopting it.

## 12. Technology decision rules

- Prefer fewer moving parts for the first working end-to-end prototype.
- Keep provider-specific code (LLM, speech) behind service interfaces.
- Keep interview policy and state transitions in LangGraph.
- Keep authentication, limits and authorization in FastAPI.
- Use PostgreSQL as the source of truth for application data.
- Add Redis, queues, vector search or microservices only when measured requirements justify them.
