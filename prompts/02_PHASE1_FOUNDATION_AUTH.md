# 02: Phase 1, Foundation and Authentication

Goal: create the frontend/backend repository foundation, PostgreSQL persistence and authenticated API boundary after the Phase 0 spike receives a human-reviewed go decision.

Design references: `docs/PROJECT_STRUCTURE.md` sections 2-3 and 7; `docs/TECH_STACK.md` sections 2, 4 and 7; `docs/DATABASE_DESIGN.md` sections 1-4; `docs/API_DESIGN.md` sections 1-2; `docs/SECURITY_AND_PRIVACY.md` section 4.

Do not copy the spike's in-memory persistence into the application path. PostgreSQL is the application database; SQLite is not an alternate environment.

---

## Task 1.1: Repository and local services

```text
TASK 1.1: Application foundation
READ ONLY: docs/TECH_STACK.md sections 1-4, docs/DEVELOPMENT_ROADMAP.md section 3
GOAL: Create the smallest runnable frontend and FastAPI backend with local PostgreSQL.
IN SCOPE:
- frontend/ Next.js + TypeScript application and backend/ FastAPI application.
- Docker Compose with PostgreSQL only; app processes run on the host for development.
- Environment-based configuration and .env.example with placeholders only.
- Health and readiness endpoints with the response conventions in docs/API_DESIGN.md.
- Basic lint, format and test commands documented for both applications.
OUT OF SCOPE: interview features, CV uploads, admin dashboard, Redis, queues, deployment infrastructure.
CONSTRAINTS:
- Do not add dependencies beyond the documented stack without approval.
- Never commit secrets. Readiness must not expose credentials or internal details.
DONE WHEN:
- Frontend and backend start locally.
- PostgreSQL readiness succeeds and `/health` and `/ready` return safe responses.
- `.env` is ignored and `.env.example` contains no real credentials.
```

## Task 1.2: Database and migrations

```text
TASK 1.2: PostgreSQL schema foundation
READ ONLY: docs/DATABASE_DESIGN.md sections 1-4, docs/TECH_STACK.md section 7
GOAL: Set up SQLAlchemy async persistence and Alembic migrations for the initial identity and interview foundation.
IN SCOPE:
- SQLAlchemy base, async database session and Alembic configuration.
- Initial users, candidate_profiles, interview_sessions and interview_questions models only.
- Foreign keys, ownership columns, uniqueness, timestamps and indexes justified by docs/DATABASE_DESIGN.md.
- One migration that upgrades a clean PostgreSQL database.
OUT OF SCOPE: CV, answers, evaluations, usage_records, graph checkpoints and deletion workflows.
CONSTRAINTS:
- PostgreSQL only; no SQLite fallback.
- Do not invent deletion or retention policy. Use explicit FK behavior and document unresolved policy.
DONE WHEN:
- Migration upgrades a clean database successfully.
- Model constraints match the documented relationships and unique rules.
- Database tests use PostgreSQL, not SQLite.
```

## Task 1.3: Authentication and ownership boundary

```text
TASK 1.3: Authentication foundation
READ ONLY: docs/API_DESIGN.md sections 1-2, docs/SECURITY_AND_PRIVACY.md section 4, docs/DATABASE_DESIGN.md section 2
GOAL: Implement the selected mature authentication approach and current-user dependency before any production interview endpoint.
IN SCOPE:
- Select a maintained authentication library/provider compatible with the stack and document the decision and trade-offs.
- User registration/login or identity-provider integration, logout/revocation behavior, and current-user dependency as supported by that choice.
- Password hashing, if local passwords are selected; secure cookie/token settings appropriate to the chosen flow.
- Ownership-check helper pattern and one protected test route.
- Generic authentication errors that do not reveal whether an account exists.
OUT OF SCOPE: full profile CRUD, interview endpoints, password reset email delivery, social login, admin roles.
CONSTRAINTS:
- Do not implement custom password cryptography or invent token storage.
- Keep secrets in environment configuration; add no real secret values.
- Record any decision that requires later security review.
DONE WHEN:
- Anonymous access to a protected route is rejected.
- Authenticated identity resolves to the correct user.
- Logout/revocation behavior is tested for the selected approach.
- Authentication and data ownership decisions are documented.
```

## Phase 1 exit gate

Do not start Phase 2 until frontend, backend, PostgreSQL migrations and the selected authentication flow run locally, and a protected route rejects anonymous requests. All user-owned interview endpoints added later must enforce ownership.
