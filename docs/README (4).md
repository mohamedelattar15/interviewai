# InterviewAI

> **Practice interviews by voice. Improve your answers with structured, evidence-based feedback.**

InterviewAI is a voice-based interview practice application. It lets a candidate rehearse realistic interviews, answer questions aloud, receive adaptive follow-up questions, and review a structured report after the session.

InterviewAI is a **learning and preparation tool**. It is not a recruitment platform, does not make hiring decisions, and does not claim to predict employability.

## Contents

- [What is InterviewAI?](#what-is-interviewai)
- [The problem it addresses](#the-problem-it-addresses)
- [Main features](#main-features)
- [How an interview works](#how-an-interview-works)
- [Languages and interview modes](#languages-and-interview-modes)
- [Technology at a glance](#technology-at-a-glance)
- [Architecture](#architecture)
- [Cost model](#cost-model)
- [Repository structure](#repository-structure)
- [Development status and roadmap](#development-status-and-roadmap)
- [Run locally](#run-locally)
- [Privacy and responsible use](#privacy-and-responsible-use)
- [Documentation](#documentation)
- [References](#references)

## What is InterviewAI?

InterviewAI simulates an interview between a candidate and an AI interviewer. The candidate can provide a CV and a job description, configure the practice session, and then conduct a spoken interview in the selected language.

The application combines two complementary systems:

1. **Browser voice layer** (speech recognition and speech synthesis) turns the candidate's speech into text and reads the interviewer's questions aloud.
2. **LangGraph + DeepSeek** manage the structured interview: planning, choosing the next question, deciding whether a follow-up is useful, evaluating answers and producing the final report.

The FastAPI backend coordinates both and owns application rules, persistence, authorization and usage limits.

The conversation is **turn-based**: the candidate answers, confirms the transcript, and the interviewer responds after a short delay. This is a deliberate trade-off for low cost and full control over the interview flow.

## The problem it addresses

Interview preparation is often difficult to personalize. Candidates may practise generic questions without knowing whether those questions match a particular role, and they may not receive consistent feedback on the substance and structure of their answers.

InterviewAI aims to make practice more accessible and repeatable by offering:

- practice tailored to a CV and a target job description;
- spoken rather than exclusively text-based interaction;
- multiple interview formats and difficulty levels;
- feedback tied to observable answer content;
- a report that helps the candidate identify what to practise next.

## Main features

### Planned MVP features

- Create and configure a practice interview.
- Provide a CV and a target job description (or enter a profile manually).
- Choose interview type, language (English or French), difficulty and question count.
- Hear questions read aloud and answer through the browser microphone.
- Review and correct the transcript before submitting an answer.
- Receive a controlled follow-up or next-question decision.
- Save transcripts and structured answer evaluations, subject to user consent.
- Generate a final practice report with strengths, improvement areas and suggested exercises.
- Review previous sessions and reports.
- Fall back to typed answers when speech recognition is unavailable.

### Later enhancements

- Server-side speech recognition and higher-quality synthetic voices.
- Modern Standard Arabic and other languages.
- More robust CV parsing and candidate-profile editing.
- Question libraries and role-specific reference answers.
- Exportable reports and progress tracking.
- Optional real-time voice provider (for example OpenAI Realtime) if a budget exists.

Features are roadmap items until implemented and tested; this README does not imply that every feature is already available.

## How an interview works

1. **Prepare context:** the candidate provides a CV and job description, or enters profile details manually.
2. **Configure practice:** choose language, interview type, difficulty and session length.
3. **Build the plan:** the backend asks LangGraph (using DeepSeek) to create a bounded interview plan.
4. **Ask:** the browser reads the current question aloud with speech synthesis.
5. **Answer:** the candidate speaks; the browser transcribes. The candidate reviews and confirms the transcript.
6. **Decide:** the backend sends the confirmed answer to LangGraph, which decides in one short step whether to ask a follow-up or move on.
7. **Evaluate:** each answer is evaluated against a transparent practice rubric, outside the critical path.
8. **Report:** at the end, the application generates and stores a final report.

**Design boundary:** the browser handles audio only. LangGraph owns interview progression. DeepSeek generates text. FastAPI coordinates and enforces limits.

## Languages and interview modes

### Language strategy

The MVP supports **English and French**. Other languages (for example Modern Standard Arabic) are introduced only after a dedicated evaluation set and quality gates exist.

Speech recognition and synthesis quality varies by browser, operating system and language. Do not claim a transcription accuracy percentage until a test corpus, annotation rules and metric (for example, word error rate) have been defined.

### Interview modes

- Technical
- Human resources (HR)
- Behavioral
- Situational
- General
- Role- or domain-specific

## Technology at a glance

| Layer | Technology | Responsibility |
|---|---|---|
| Web application | Next.js, TypeScript, Tailwind CSS | User interface, session configuration, interview screen and reports |
| Voice (MVP) | Browser Web Speech API (recognition + synthesis) | Speech-to-text and text-to-speech, at no API cost |
| API | Python, FastAPI, Pydantic | HTTP API, validation, authentication, orchestration and policy enforcement |
| LLM | DeepSeek API (initial model: `deepseek-flash`; optional stronger model after evaluation) | Plan, follow-up decision, evaluation and report generation |
| Workflow orchestration | LangGraph | Interview state, pause/resume between candidate turns |
| Persistence | PostgreSQL, SQLAlchemy, Alembic | Users, profiles, sessions, questions, transcripts, evaluations and checkpoints |
| Optional semantic search | pgvector | Only if a tested feature needs it |
| Local environment | Docker Compose | Reproducible local services |
| Testing | pytest, Vitest/Testing Library, Playwright | Unit, integration and end-to-end checks |

See [`docs/TECH_STACK.md`](docs/TECH_STACK.md) for the rationale and [`docs/LLM_AND_COST.md`](docs/LLM_AND_COST.md) for model roles.

## Architecture

```mermaid
flowchart LR
    C[Candidate] --> UI[Next.js browser app]
    UI -->|speech to text / text to speech| BV[Browser voice APIs]
    UI -->|HTTPS API| API[FastAPI backend]
    API --> LG[LangGraph interview workflow]
    LG -->|JSON requests| LLM[DeepSeek API]
    LG --> DB[(PostgreSQL)]
    API --> DB
    LG -->|Interviewer turn| API
    API --> UI
    API -->|Final report| UI
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/VOICE_AND_LANGGRAPH.md`](docs/VOICE_AND_LANGGRAPH.md).

## Cost model

The MVP is designed to be free for candidates, not guaranteed to have zero operating cost. The service operator pays the LLM API and any hosted infrastructure unless a current free allowance covers them:

| Item | Estimated cost |
|---|---|
| Speech recognition and synthesis (browser) | No API cost |
| DeepSeek text calls per session | Roughly 1–3 US cents in the illustrative token scenario; actual cost varies by usage, model, cache and pricing period |
| PostgreSQL and hosting (local development) | No hosting bill locally; public deployment may cost money |

The estimate depends on token counts and published prices, both of which change. Measure real usage during the technical spike. See [`docs/LLM_AND_COST.md`](docs/LLM_AND_COST.md).

## Repository structure

```text
InterviewAI/
├── frontend/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── services/
│   │   └── voice/            # SpeechInput / SpeechOutput providers
│   └── types/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   │   └── llm/          # LLM provider interface (DeepSeek)
│   │   └── agents/           # LangGraph graph, state, nodes, prompts
│   └── tests/
├── docs/
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

## Development status and roadmap

The roadmap is milestone-based. A milestone is complete only when its acceptance checks and tests pass. The repository is currently at Phase 0; the spike currently uses in-memory session state.

| Phase | Focus | Exit condition |
|---|---|---|
| 0 | Technical spike | A spoken question → answer → DeepSeek decision → next question loop works for three turns |
| 1 | Foundation and authentication | Frontend, API, database, migrations and login run locally |
| 2 | Voice interface | Recognition, synthesis, transcript review, typed fallback and browser checks work |
| 3 | Candidate context | CV/JD ingestion produces an editable structured profile |
| 4 | Interview workflow | LangGraph plans questions and resumes correctly between turns |
| 5 | Evaluation and report | Evaluations include evidence and useful qualitative feedback |
| 6 | MVP hardening | Rate limits, privacy controls, deletion and tests are in place |
| 7 | Optional upgrades | Server-side speech, better voices, more languages |

A detailed plan is in [`docs/DEVELOPMENT_ROADMAP.md`](docs/DEVELOPMENT_ROADMAP.md).

## Run locally

The exact commands are finalized with the first implementation milestone. The intended environment is:

- Node.js LTS and npm
- Python 3.11 or a project-pinned supported version
- Docker Desktop with Docker Compose
- Git
- A DeepSeek API key
- Chrome or Edge for the best speech-recognition support

Example backend `.env` (never commit it):

```env
APP_ENV=development
DATABASE_URL=postgresql+asyncpg://interviewai:local_dev_password@localhost:5432/interviewai
DEEPSEEK_API_KEY=your_key_here
DEEPSEEK_BASE_URL=https://api.deepseek.com
LLM_MODEL_FAST=deepseek-flash
LLM_MODEL_REPORT=deepseek-flash
FRONTEND_URL=http://localhost:3000
MAX_QUESTIONS_PER_SESSION=8
MAX_SESSION_SECONDS=1800
```

Verify model names and price schedules against the [official DeepSeek pricing page](https://api-docs.deepseek.com/quick_start/pricing/) before use. The administrator-only LLM Observability page is planned to show token use, estimated cost, latency, retries and failures; estimates are not provider invoices.

| Service | Local address |
|---|---|
| Next.js | http://localhost:3000 |
| FastAPI | http://localhost:8000 |
| FastAPI Swagger UI | http://localhost:8000/docs |
| PostgreSQL | localhost:5432 |

Local-first is not offline: the LLM is a hosted service and speech recognition may use a remote service depending on the browser.

## Privacy and responsible use

CVs and transcripts may contain personal information. The implementation must therefore:

- explain what data is collected and why, including which external providers receive it;
- obtain an informed user choice before processing;
- store no audio on the server;
- send the LLM only the minimum text it needs (remove direct identifiers such as name, email and phone number);
- define retention periods and deletion behavior;
- protect credentials and personal data;
- avoid emotion inference, accent scoring, appearance assessment and hiring recommendations;
- present feedback as practice guidance, not an objective measure of a person's worth or employability.

The project should be reviewed against Morocco's Law 09-08 and applicable CNDP requirements (and GDPR if European users are targeted) before handling real users' personal data. This README is not legal advice.

## Documentation

| Document | Purpose |
|---|---|
| [`PRODUCT_OVERVIEW.md`](docs/PRODUCT_OVERVIEW.md) | Product goals, users, use cases and scope |
| [`TECH_STACK.md`](docs/TECH_STACK.md) | Technology choices and responsibilities |
| [`PROJECT_STRUCTURE.md`](docs/PROJECT_STRUCTURE.md) | Repository layout, file responsibilities and organization rules |
| [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Components, data flow and system boundaries |
| [`VOICE_AND_LANGGRAPH.md`](docs/VOICE_AND_LANGGRAPH.md) | Browser voice layer and LangGraph interaction |
| [`LLM_AND_COST.md`](docs/LLM_AND_COST.md) | DeepSeek usage, model roles and cost estimate |
| [`DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) | Logical entities and persistence decisions |
| [`API_DESIGN.md`](docs/API_DESIGN.md) | Proposed endpoints and API conventions |
| [`DEVELOPMENT_ROADMAP.md`](docs/DEVELOPMENT_ROADMAP.md) | Phases, tasks, acceptance criteria and priorities |
| [`EVALUATION_AND_TESTING.md`](docs/EVALUATION_AND_TESTING.md) | Evaluation approach and quality gates |
| [`SECURITY_AND_PRIVACY.md`](docs/SECURITY_AND_PRIVACY.md) | Security, cost controls and privacy requirements |

## References

- DeepSeek API: [Documentation](https://api-docs.deepseek.com/)
- MDN: [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
- LangGraph: [Python overview](https://reference.langchain.com/python/langgraph/overview)
- LangGraph: [Interrupts and human-in-the-loop](https://docs.langchain.com/oss/python/langgraph/interrupts)
- LangGraph: [Checkpointing](https://langchain-ai.github.io/langgraph/reference/checkpoints/)
- Next.js: [Documentation](https://nextjs.org/docs)
- FastAPI: [Documentation](https://fastapi.tiangolo.com/)
- SQLAlchemy: [Documentation](https://docs.sqlalchemy.org/)
- PostgreSQL: [Documentation](https://www.postgresql.org/docs/)
- Docker Compose: [Documentation](https://docs.docker.com/compose/)
- CNDP: [Moroccan data-protection laws and texts](https://www.cndp.ma/textes-et-lois/)
- Morocco: [Law 09-08 reference](https://bdj.mmsp.gov.ma/Fr/Document/8974-Dahir.aspx)

---

**Project status:** planning and technical validation. Update this section as milestones are completed.
