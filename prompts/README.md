# InterviewAI: Agent Prompt Library

Structured prompts for the AI coding agent in VS Code (Copilot Agent, Claude Code, Cline, Cursor, Continue or similar). They are written to get three things: the architecture defined in `docs/`, small clean code, and low token use.

## 1. How the library works

| Layer | File | How it is used |
|---|---|---|
| Persistent rules | `00_AGENT_RULES.md` | Copied once into the agent's instruction file. Loaded in every session, so task prompts stay short. |
| Phase prompts | `01_` to `07_` | One task prompt pasted per session, in order. |
| Runtime prompts | `08_RUNTIME_LLM_PROMPTS.md` | The prompts the application itself sends to DeepSeek. Used when building Phases 0, 4 and 5. |
| Quality prompts | `09_QUALITY_PROMPTS.md` | Run after each task: review, simplify, debug, test, token audit, security, docs sync. |

## 2. One-time setup

1. Copy the block in `00_AGENT_RULES.md` into your agent's persistent instruction file. Common locations (check your tool's documentation):
   - GitHub Copilot: `.github/copilot-instructions.md`
   - Claude Code: `CLAUDE.md`
   - Cline: `.clinerules`
   - Cursor: `.cursor/rules/`
   - Tools that read `AGENTS.md`: `AGENTS.md`
2. Keep the `docs/` folder in the repository. The prompts point to it by path and section instead of repeating it. `docs/PROJECT_STRUCTURE.md` defines where implementation files belong.
3. Commit the prompts and rules, so the agent's instructions are versioned with the code.

## 3. The loop for every task

```text
1. Start a NEW chat/session            (clean context = fewer tokens, fewer mistakes)
2. Paste ONE task prompt, fill the [brackets]
3. Agent replies with a plan (max 10 lines)   -> you approve or correct it
4. Agent implements, runs tests, reports in the fixed format
5. Run the review prompt (09, Q1) in a fresh session
6. Commit. If a contract changed, run the docs-sync prompt (09, Q7)
```

Do not skip step 3. A wrong plan costs 10 lines to fix; wrong code costs thousands of tokens.

## 4. Token discipline

| Habit | Why it saves tokens |
|---|---|
| One task per session | Old conversation is re-read on every turn. A short session is a cheap session. |
| Point to `docs/X.md §n`, never paste docs | The agent reads only the section it needs. |
| "Read only" list in every prompt | Stops the agent from scanning the whole repository. |
| Plan first, then code | Wrong directions are caught before files are written. |
| Ask for diffs and summaries, not full files | Output tokens are the expensive ones. |
| Run tests with quiet flags (`pytest -q`, `npm test --silent`) | Long logs are re-read on every turn. |
| Smaller model for small tasks, stronger model for architecture and review | Matches cost to difficulty. |
| Handoff summary instead of a long session (09, Q8) | Carries state without carrying history. |

## 5. Source of truth

Order of authority when instructions disagree:

1. `docs/` (the agreed design)
2. `00_AGENT_RULES.md`
3. The task prompt
4. The agent's own assumptions (lowest)

If a task prompt contradicts `docs/`, the agent must stop and ask. It must not silently pick one.

## 6. Prompt anatomy

Every task prompt uses the same fields so the agent knows exactly what is expected:

| Field | Purpose |
|---|---|
| `READ ONLY` | The exact files and doc sections to read. Everything else is off-limits unless the plan justifies it. |
| `GOAL` | One sentence describing the outcome. |
| `IN SCOPE` / `OUT OF SCOPE` | The boundary. Out-of-scope items are tempting extras the agent must not add. |
| `CONSTRAINTS` | Task-specific limits on top of the persistent rules. |
| `DONE WHEN` | Checks that can be run, not opinions. |

The plan-first protocol and the report format live in `00_AGENT_RULES.md`, so they are not repeated in each prompt.

## 7. File index

| File | Phase | Content |
|---|---|---|
| `00_AGENT_RULES.md` | All | Persistent rules for the agent |
| `01_PHASE0_SPIKE.md` | 0 | Browser voice + FastAPI + LangGraph + DeepSeek loop |
| `02_PHASE1_FOUNDATION_AUTH.md` | 1 | Repository, database, migrations, authentication |
| `03_PHASE2_VOICE_UI.md` | 2 | Speech providers and the interview screen |
| `04_PHASE3_CANDIDATE_CONTEXT.md` | 3 | Profile, job description, CV upload and extraction |
| `05_PHASE4_INTERVIEW_WORKFLOW.md` | 4 | LangGraph workflow, checkpoints, start/answer endpoints |
| `06_PHASE5_EVALUATION_REPORT.md` | 5 | Rubrics, background evaluation, final report |
| `07_PHASE6_HARDENING.md` | 6 | Limits, usage accounting, consent, deletion, security tests |
| `08_RUNTIME_LLM_PROMPTS.md` | 0, 4, 5 | Prompts the app sends to DeepSeek |
| `09_QUALITY_PROMPTS.md` | All | Review, simplify, debug, test, token audit, security, docs sync |

## 8. Honest limits

- These prompts reduce mistakes; they do not remove the need to read the diff. Review every change before committing.
- Tool names, file locations and model names change. Verify the DeepSeek model names, LangGraph APIs and package versions against current documentation before relying on the examples.
- Prompts are hypotheses. After a few tasks, edit the rules file with whatever the agent keeps getting wrong.
