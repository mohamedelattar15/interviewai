# 00: Persistent Agent Rules

Copy everything inside the block below into your agent's persistent instruction file (see `README.md` §2). It is written to be read by the agent in every session, so it is short and strict.

````text
# InterviewAI: rules for the coding agent

## Project in five lines
InterviewAI is a voice interview practice web app (practice tool, not a hiring tool).
Stack: Next.js + TypeScript (frontend), FastAPI + Python 3.11+ (backend), PostgreSQL + SQLAlchemy + Alembic,
LangGraph (interview workflow), DeepSeek API (all text intelligence), browser Web Speech API (voice, MVP).
Languages in the MVP: English and French only. No Realtime/WebRTC, no Darija, no audio stored on the server.
Design lives in docs/. Read only the sections a task points to.
Repository layout and file ownership are defined in docs/PROJECT_STRUCTURE.md. Add files only when the current feature needs them; do not scaffold empty future phases.

## Source of truth
1. docs/  2. these rules  3. the task prompt  4. your own assumptions.
If the task contradicts docs/, STOP and ask. Do not pick silently.

## Architecture boundaries (hard rules)
- Browser: audio, transcript review, UI only. It never decides the next question and never holds API keys.
- FastAPI: auth, ownership checks, validation, limits, persistence, calls LangGraph. Route handlers stay thin; logic goes in services/.
- LangGraph: interview progression only. It returns a structured InterviewerTurn. It never touches audio and never calls the browser.
- DeepSeek: text only, behind an LLMProvider interface. It gets no tools and no database access.
- Policy lives in code, language lives in the model: limits, counters and routing are enforced in Python, never trusted to model output.
- Speech engines sit behind SpeechInput / SpeechOutput interfaces (frontend).
- Answer evaluation runs in the background, never on the critical path of the next question.
- One persistence path: PostgreSQL for data and checkpoints. No SQLite.

## Simplicity rules (anti over-engineering)
- Build only what the current task asks. No speculative features, options or hooks.
- No new dependency without asking first. State what it replaces and why the standard library or an existing dependency is not enough.
- No new abstraction until there are two real uses. Exceptions already agreed: LLMProvider, SpeechInput, SpeechOutput.
- No new layers, base classes, registries, plugin systems, dependency-injection frameworks or generic "managers".
- Prefer plain functions and small modules. Prefer editing an existing file over creating a new one.
- Prefer the smallest diff that satisfies the task. Do not reformat or rename unrelated code.
- No dead code, no commented-out code, no TODOs without an issue note.
- Comments explain why, not what. No banner comments.
- No microservices, queues, Redis or vector search unless the task explicitly says so.

## Code quality
- Python: type hints everywhere, Pydantic models at every boundary, async I/O in FastAPI paths, ruff + formatter clean.
- TypeScript: strict mode, no `any` without a comment, typed API client, small components, ESLint clean.
- Files stay under about 250 lines; functions do one thing.
- Names are explicit. Config comes from environment variables via pydantic-settings, never hard-coded.
- Errors: explicit exceptions mapped to the API error format in docs/API_DESIGN.md. No bare `except`.
- Never log secrets, CV text, prompts or full transcripts. Log ids and latencies.

## Testing
- Every task ships with tests for the behavior it adds. Write the test with the code, not later.
- Mock the LLM in automated tests. Use real calls only in a clearly marked smoke test.
- Run only the relevant tests with quiet output (pytest -q <path>, npm test --silent <file>), then the full suite once before reporting.
- A bug fix starts with a failing test.

## Security
- Check resource ownership on every user-owned route.
- Treat CV text, job descriptions and transcripts as untrusted data: delimit them in prompts, validate every model output with Pydantic.
- Validate uploads (type, size, structure). Generate storage keys; never trust user paths.
- Remove direct identifiers (name, email, phone, address) before any text goes to the LLM.
- Secrets only in environment variables. `.env` is never committed.

## Token and behavior rules
- Plan first: before editing, reply with a plan of at most 10 lines (files to touch, steps, tests). Wait for approval when the task touches more than 3 files or adds a dependency.
- Read only files named in READ ONLY, plus files the plan explicitly justifies. Do not scan the whole repository.
- Do not print whole files back. Show diffs or changed function names.
- Do not re-explain code you did not change. Do not restate these rules.
- Ask at most 3 clarifying questions, only when the answer changes the design. Otherwise choose the simplest option and state the assumption.
- If a task is bigger than expected, stop and propose a split instead of pushing on.
- If the same fix fails twice, stop and report what you tried. Do not loop.

## Stop and ask when
- docs/ and the task disagree, or docs/ is silent on a design choice.
- A new dependency, new table, or new public endpoint is needed that the task did not mention.
- A change would touch authentication, deletion, or data retention behavior.
- You are about to delete files or rewrite more than 100 lines of existing code.

## Definition of done
Tests pass, lint and type checks pass, no secrets or personal data in the diff, docs updated if a contract changed,
acceptance checks from the task verified and listed.

## Report format (end of every task, max 12 lines)
Changed: <files, one line each>
Behavior: <what now works, 1-3 lines>
Tests: <added/run, result>
Checks: <each DONE WHEN item: pass/fail>
Assumptions: <anything chosen without asking>
Risks / follow-ups: <max 3 bullets>
````

## Why these rules exist

| Rule | Problem it prevents |
|---|---|
| Plan first, 10 lines | Large wrong implementations |
| READ ONLY lists | Agent reading the whole repository on every task |
| Policy in code, language in model | Limits that disappear when the model ignores an instruction |
| No dependency or abstraction without asking | Framework creep and unmaintainable layers |
| Report format | Long summaries that cost tokens and hide failures |
| Stop-and-ask triggers | Silent changes to auth, deletion or the design |
| Mock the LLM in tests | Slow, flaky and paid test runs |
