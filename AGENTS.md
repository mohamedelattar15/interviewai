# Project Instructions

## Skills Enforcement

For every substantial task:

1. Identify all relevant installed skills.
2. Explicitly invoke relevant skills using their names.
3. Read their complete SKILL.md instructions.
4. Follow their actual workflows.
5. Record evidence of their usage.

Never confuse skill availability with skill execution.

At the end of substantial tasks, provide a Skills Usage Report
with:
- Skill name
- SKILL.md inspected
- Workflow followed
- Concrete contribution
- Evidence or UNKNOWN status

Do not force irrelevant skills into unrelated tasks.

## 1. Core Rules

- Understand existing code before changing it.
- Preserve the existing architecture and conventions.
- Make the smallest change that solves the requested problem.
- Do not modify unrelated files.
- Do not rewrite working code without a clear reason.
- Never invent APIs, functions, dependencies or project behavior.
- Ask before destructive operations.

## 2. Token Efficiency

- Search before reading files.
- Read only relevant files and sections.
- Avoid repeatedly exploring already-understood architecture.
- Reuse verified project knowledge from MEMORY.md.
- Consult detailed documentation only when relevant.
- Avoid unnecessary explanations and repeated summaries.
- Do not call tools without a clear purpose.
- Avoid unnecessary agent handoffs.

## 3. Memory

- Read MEMORY.md when starting a substantial project task.
- Use its references to locate detailed information.
- Update memory only when important project knowledge changes.
- Do not duplicate documentation inside memory.
- Never store secrets, credentials or API keys.

## 4. Coding Standards

- Follow existing naming and formatting conventions.
- Prefer simple, maintainable solutions.
- Avoid unnecessary dependencies.
- Preserve compatibility unless explicitly asked otherwise.
- Handle errors appropriately.
- Keep changes focused.

## 5. Testing

- Identify relevant tests before making changes.
- Run appropriate tests after modifications.
- Report tests that were not run.
- Never claim that unexecuted tests passed.

## 6. Communication

Before complex changes, briefly explain the intended approach.

After changes, report:
- What changed.
- Which files changed.
- Tests performed.
- Known limitations.

## 7. Safety

- Never expose secrets.
- Never delete user data without approval.
- Never overwrite unrelated work.
- Never commit, push or deploy without authorization.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## 8. Installed Skills

This project has the following installed Codex skills:

- `find-skills`
- `graphify`
- `fastapi`
- `frontend-design`
- `langchain-build-agent`
- `llm-evaluation`
- `python-resilience`

### Mandatory Skill Discovery

Before starting a substantial task:

1. Identify which installed skills are relevant.
2. Read the corresponding `.agents/skills/<skill-name>/SKILL.md`.
3. Follow the instructions and workflows defined in those files.
4. Use multiple skills when the task requires expertise across different domains.
5. Do not load unrelated skills.

### Skill Selection Rules

- Architecture and codebase analysis: `graphify`
- FastAPI backend development: `fastapi`
- Frontend UI/UX and component design: `frontend-design`
- LangGraph and agent development: `langchain-build-agent`
- LLM quality and evaluation: `llm-evaluation`
- Python reliability and error handling: `python-resilience`
- Discovering additional capabilities: `find-skills`

### Execution Requirements

- Actually read and follow the relevant SKILL.md instructions.
- Do not merely mention a skill without using its workflow.
- Prefer installed skills over reinventing existing workflows.
- Combine skills when appropriate, without unnecessary duplication.
- If a skill is missing, incompatible or irrelevant, explain why.
- Never install additional skills without explicit user approval.
- Never claim a skill was used unless its instructions were actually followed.

### Reporting

For substantial tasks, briefly report:

- Skills selected and actually used.
- Their contribution to the task.
- Any unavailable or skipped skills and the reason.

### Priority

Follow the user's current request first, then this AGENTS.md file, and the relevant skill instructions.

For read-only tasks, respect the read-only requirement even if a skill suggests modifying files.