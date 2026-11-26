# InterviewAI technical spike

This temporary Phase 0 backend validated the interview loop. PostgreSQL stores session metadata, answer-event responses and LangGraph checkpoints. The current frontend defaults to the authenticated Phase 1/2 API on port 8001; to point it at this legacy spike on port 8000, set `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` in the frontend environment. This spike has no authentication and must not be used with real candidate data.

## Backend

1. Copy the root `.env.example` to `.env` and `spike/.env.example` to `spike/.env`; set `DEEPSEEK_API_KEY` in `spike/.env` and keep database credentials consistent.
2. From the repository root, start PostgreSQL with `docker-compose up -d db`.
3. From the repository root, enter `spike/` and create the Python environment:

   ```powershell
   Set-Location .\spike
   py -3.13 -m venv backend\.venv
   .\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
   .\backend\.venv\Scripts\python.exe backend\run_dev.py
   ```

   Keep this terminal in `spike/`; restart the process after backend code changes.

The browser never receives the DeepSeek key.

The API and session-event data are persisted in PostgreSQL. Cross-process answer locking, authentication and the scripted 10-turn/browser report remain out of scope for this spike.

Follow-up prompts require one concise question (at most 24 words) on a single point; the model must not bundle multiple questions into one turn.
