# InterviewAI

AI-powered interview practice: voice or typed interviews, CV-based profile, AI evaluation and a personal usage dashboard.

**[Guide des pages et fonctionnalit?s](docs/PAGES.md)** ? what each page contains and does.

The legacy `spike/` prototype is kept for reference only; the application lives in `backend/` and `frontend/`.

## Start the Phase 0 prototype

Prerequisites: Python 3.11+, Node.js 20.9+, npm, a DeepSeek API key, and a browser with Web Speech API support for spoken answers.

1. Copy `.env.example` to `.env` and `spike/.env.example` to `spike/.env`. Set the DeepSeek key in `spike/.env`; keep PostgreSQL credentials in sync with the root `.env`.
2. Start PostgreSQL from the repository root with `docker-compose up -d db`.
3. In PowerShell, enter `spike/` before running backend commands:

   ```powershell
   Set-Location .\spike
   py -3.13 -m venv backend\.venv
   .\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
   .\backend\.venv\Scripts\python.exe backend\run_dev.py
   ```

   Keep this terminal in `spike/`; restart the API after backend code changes.
4. In another terminal, from `frontend/`, run `npm install` once and `npm run dev`.
5. Open `http://localhost:3000`.

The spike uses PostgreSQL for interview metadata, answer-event idempotency and LangGraph checkpoints. It is still an isolated prototype and must not be used for real candidate data.

## Start the Phase 1 foundation

This separate application path provides PostgreSQL migrations and account registration/login. Start PostgreSQL using the earlier Docker command, then from the repository root:

Copy `.env.example` to `.env` before starting the backend. Add your DeepSeek key to `DEEPSEEK_API_KEY` in this root `.env`; the key stays server-side.

```powershell
Set-Location .\backend
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m ruff check app migrations tests run_dev.py
.\.venv\Scripts\python.exe -m ruff format --check app migrations tests run_dev.py
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe run_dev.py
```

In another terminal, run the frontend with `npm run dev` from `frontend/`. Open `/register`, then sign in at `/login`; the protected `/account` page checks the server session. The Phase 1 API runs on `http://localhost:8001`, alongside the Phase 0 spike API on port 8000. Copy `.env.example` to `.env` first and replace `AUTH_SECRET_KEY` with a random value for any non-local environment.

Frontend component tests use Vitest and Testing Library: run `npm test` from `frontend/`. They cover the interview pre-flight fallback and answer retry with the same `event_id`.

## Local database

Docker Compose runs PostgreSQL only; the app processes run directly on the host during this phase.

## Project documentation

- [`docs/PAGES.md`](docs/PAGES.md): page-by-page features and limits.
- [`docs/README (4).md`](docs/README%20(4).md): product and technology overview.
- [`docs/PROJECT_STRUCTURE.md`](docs/PROJECT_STRUCTURE.md): file organization rules.
- [`docs/DEVELOPMENT_ROADMAP.md`](docs/DEVELOPMENT_ROADMAP.md): phases and acceptance criteria.
- [`docs/AUTHENTICATION.md`](docs/AUTHENTICATION.md): local login approach, cookie behavior and current limits.
- [`docs/BROWSER_MATRIX.md`](docs/BROWSER_MATRIX.md): manual voice verification per browser.
- [`prompts/README.md`](prompts/README.md): implementation prompt library.
