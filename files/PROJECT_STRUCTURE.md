# InterviewAI: Project Structure and File Organization

This document defines the proposed repository layout and rules for keeping changes easy to find and maintain. It is a target for implementation, not a claim that these files already exist.

## 1. Organization principles

- Keep one repository with one frontend, one backend and one PostgreSQL database.
- Organize code by application responsibility and user feature; keep routes, business rules and persistence easy to follow.
- Create files when a feature needs them. Do not create empty folders, speculative modules or generic frameworks in advance.
- Prefer small functions and direct dependencies. Add a new layer only when a concrete use case requires it.
- Keep UI code in the frontend and authorization, limits, persistence and LLM calls on the backend.
- Keep LangGraph workflow code separate from FastAPI routes and provider-specific LLM code.
- Keep tests near their owning app or in a clearly named repository-level end-to-end test folder.
- Update the owning design document when a public contract, data rule or security boundary changes.

## 2. Proposed repository tree

```text
interviewai/
├── frontend/
│   ├── src/
│   │   ├── app/                      # Next.js routes and page composition
│   │   │   ├── (auth)/                # Sign-in and registration routes
│   │   │   ├── interviews/            # Interview setup and active interview routes
│   │   │   ├── history/               # Candidate session history
│   │   │   └── admin/llm/             # Administrator-only LLM observability page
│   │   ├── features/
│   │   │   ├── interview/             # Interview-specific UI and state
│   │   │   ├── candidate/             # Profile, CV and job context UI
│   │   │   └── reports/               # Evaluation and report UI
│   │   ├── shared/
│   │   │   ├── api/                   # Typed HTTP client and shared API errors
│   │   │   ├── ui/                    # Reusable UI components only when shared
│   │   │   └── voice/                 # SpeechInput and SpeechOutput implementations
│   │   └── types/                     # Shared frontend-only types, if not feature-local
│   ├── tests/                         # Frontend unit and component tests
│   ├── package.json
│   └── ...
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app creation and router registration
│   │   ├── api/v1/                    # HTTP routes and request dependencies
│   │   ├── core/                      # Configuration, auth, errors and logging
│   │   ├── db/                        # SQLAlchemy base, sessions and migrations config
│   │   ├── models/                    # SQLAlchemy persistence models
│   │   ├── schemas/                   # Pydantic request/response contracts
│   │   ├── services/                  # Application use cases and provider clients
│   │   │   ├── llm/                   # LLMProvider and DeepSeek implementation
│   │   │   └── ...                    # Feature services added when needed
│   │   └── workflows/                 # LangGraph state, nodes and graph construction
│   ├── migrations/                    # Alembic migrations
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
│   ├── pyproject.toml
│   └── ...
├── tests/e2e/                         # Cross-app user flows (Playwright)
├── docs/                              # Product, architecture, API, data and operations docs
├── prompts/                           # Coding-agent task prompts and runtime prompt source text
├── docker-compose.yml                 # Local PostgreSQL only in the initial setup
├── .env.example                       # Names and safe placeholders only
├── .gitignore
└── README.md                          # Repository entry point and quick start
```

The tree is intentionally a guide, not a requirement to create every directory on day one. If a product route or feature is not implemented yet, its folder should not exist just to match this diagram.

## 3. Where code belongs

| Change | Primary location | Keep out of |
|---|---|---|
| HTTP endpoint and request parsing | `backend/app/api/v1/` | LLM prompt logic and SQL-heavy workflows |
| Application rule or use case | `backend/app/services/` | FastAPI route handlers |
| Database entity and migration | `backend/app/models/`, `backend/migrations/` | Pydantic API schemas |
| Request/response validation | `backend/app/schemas/` | SQLAlchemy models |
| Interview planning/progression | `backend/app/workflows/` | Browser and route code |
| LLM call, retries and token usage | `backend/app/services/llm/` | Frontend and graph state-machine policy |
| Route/page composition | `frontend/src/app/` | Direct database or provider calls |
| Feature-specific view/state | `frontend/src/features/<feature>/` | Shared UI until a second real use exists |
| Reusable browser speech API | `frontend/src/shared/voice/` | Interview progression decisions |
| Admin LLM metrics page | `frontend/src/app/admin/llm/` | Candidate routes or provider credentials |
| Admin usage endpoints | `backend/app/api/v1/` with service logic | Public candidate usage endpoint |
| Product or API contract change | Owning file in `docs/` | Prompt files as the only specification |

Routes should validate and delegate. Services should coordinate a use case. Workflow nodes should make interview decisions. Database models should describe stored records. Avoid implementing the same rule in more than one layer.

## 4. Naming and file size

- Use `snake_case.py` for Python modules and `PascalCase.tsx` for React components; use descriptive lowercase names for route segments and utility modules.
- Name modules after a specific responsibility, such as `answer_submission.py` or `usage_metrics.py`; avoid vague names such as `manager.py`, `helpers.py` or `common.py` when a precise name is possible.
- Keep files around 250 lines or less as a signal to review responsibility boundaries, not as a mechanical split rule.
- Keep feature-specific types next to their feature. Promote them to shared types only when multiple features genuinely use them.
- Do not duplicate API schemas manually across layers when generation or a single documented contract can keep them aligned; do not add a schema-generation tool until implementation proves it is needed.

## 5. Tests and ownership

- Backend unit tests live in `backend/tests/unit/`; tests requiring PostgreSQL or real app wiring live in `backend/tests/integration/`.
- Frontend component and state tests live in `frontend/tests/` or alongside the component when that convention is selected consistently.
- Browser flows spanning frontend and backend live in `tests/e2e/`.
- Every new behavior gets tests in the layer that owns the behavior. Authorization, cost limits, idempotency and data deletion need integration/security coverage.
- Mock the LLM by default. Real provider calls belong only in an explicitly marked, opt-in smoke test.

## 6. Change workflow

For each feature:

1. Identify the user-visible behavior and its owning contract in `docs/`.
2. Add only the files required for that behavior, following the locations above.
3. Keep route handling, use-case logic, workflow policy and UI responsibility separate.
4. Add tests where the behavior is owned; update migrations when stored data changes.
5. Update API, database, privacy, cost or operations documentation when the contract changes.
6. Verify the feature's acceptance criteria before moving to the next roadmap phase.

## 7. Initial creation order

Create the layout incrementally in this order:

1. Root repository files and `docs/`; complete Phase 0 in an isolated `spike/` area.
2. `frontend/` and `backend/` applications, local PostgreSQL configuration and migration foundation.
3. Authentication and protected route dependencies.
4. Voice interview UI and persisted answer flow.
5. Candidate context and private CV storage.
6. Interview workflow and PostgreSQL checkpointing.
7. Evaluations, reports, quotas and LLM usage metrics.
8. Administrator-only observability page, deployment setup and launch operations.

Do not let the Phase 0 spike become a second production app. Reuse validated concepts, then implement the production path in the main frontend/backend structure with authentication and PostgreSQL.
