# InterviewAI

AI-powered interview practice: voice or typed interviews, CV-based profile, AI evaluation and a personal usage dashboard.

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

## Start InterviewAI in personal mode

Start PostgreSQL with `docker compose up -d db` from the repository root.

If the root `.env` does not exist, copy `.env.example`. For personal use, keep `APP_ENV=development` and `LOCAL_NO_AUTH=true`. Add your DeepSeek key to `DEEPSEEK_API_KEY` in the root `.env`.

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

In another terminal, run `npm run dev` from `frontend/` and open `http://localhost:3000`. The personal mode opens the interview directly and stores its data under a technical local profile. Sessions recorded under a previous account remain in PostgreSQL under that account.

The local API listens on `127.0.0.1:8001`. Keep it on loopback in personal mode. Write requests must come from `FRONTEND_URL`, which defaults to `http://localhost:3000`. The **Paramètres** page saves display and interview preferences in the current browser.

Frontend component tests use Vitest and Testing Library: run `npm test` from `frontend/`. They cover the interview pre-flight fallback and answer retry with the same `event_id`.

## Local database

Docker Compose runs PostgreSQL only; the app processes run directly on the host during this phase.

## Project documentation

- [Architecture](docs/architecture.md)
- [Current state](docs/current-state.md)
- [Technical decisions](docs/decisions.md)
- [Frontend design guide](FrontSkills.md)
- [`prompts/README.md`](prompts/README.md): implementation prompt library.
