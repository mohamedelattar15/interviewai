# 09: Quality Prompts

Cross-cutting prompts to run after a task or when something goes wrong. Each one is self-contained and short. Run them in a fresh session, and prefer a stronger model for Q1, Q2 and Q6.

---

## Q0: Plan check (before coding, any task)

```text
Do not write code yet. For the task above, reply in at most 10 lines:
1. Files you will change or create (and why each one).
2. Steps in order.
3. Tests you will add.
4. Anything in docs/ that conflicts or is missing.
5. Assumptions you are making.
Then wait for my approval.
```

## Q1: Review a change

```text
Review the uncommitted changes (git diff). Read only the changed files and the docs sections they implement.
Check, in this order, and report only real findings:
1. Violations of the architecture boundaries in the agent rules (browser vs backend vs graph vs model).
2. Bugs, race conditions, missing ownership checks, missing error handling.
3. Unnecessary complexity: abstractions with one use, extra layers, dead code, speculative options, new dependencies.
4. Missing or weak tests for the behavior added.
5. Secrets, personal data or full transcripts in logs, fixtures or prompts.
Output: a table with severity (high/medium/low), file:line, problem, minimal fix. No praise, no summary of what the code does. If there are no findings, say "No findings" and list what you verified.
```

## Q2: Simplify

```text
Simplify [file or module] without changing behavior.
READ ONLY: that file, its tests.
Remove: unused code, one-use abstractions, redundant layers, defensive code for impossible states, comments that restate code.
Keep: tests green, public function signatures, documented interfaces (LLMProvider, SpeechInput, SpeechOutput).
Do not add features, dependencies or new files unless it deletes more than it adds.
Report: lines before/after, what was removed, test result.
```

## Q3: Debug

```text
Bug: [observed behavior] / expected: [expected behavior] / how to reproduce: [steps or failing test].
READ ONLY: the failing test, the function it exercises, its direct callers.
1. Write or fix a failing test that reproduces the bug first.
2. State the root cause in two sentences before changing anything.
3. Apply the smallest fix that makes the test pass.
4. Run the related tests quietly, then the full suite once.
If the first fix does not work, stop and report what you learned instead of trying random changes.
```

## Q4: Test gap

```text
For [module], list behaviors that are untested or weakly tested, ranked by risk (security and data-loss first).
READ ONLY: the module and its test file.
Then write only the tests for the top 5, using fakes for the LLM and the database test fixtures already in the repo.
No snapshot tests of large objects. No tests that only assert mocks were called.
Report: tests added, what each protects against, run result.
```

## Q5: Token audit (for the application's LLM calls)

```text
Audit how the application uses the LLM. READ ONLY: backend/app/services/llm/, backend/app/agents/, prompts in backend/app/agents/prompts/, and the usage_records table definition.
For each call site report: prompt name, what is sent as input, whether max_tokens and timeout are set, whether reasoning mode is on, whether stable text comes before variable text, whether untrusted data is wrapped in <data> tags, and whether more than needed is sent (full history, full CV, repeated profile text).
Compare with the budget in prompts/08_RUNTIME_LLM_PROMPTS.md §10.
Output: a table of findings with the estimated tokens saved per session and the minimal change. Do not change code.
```

## Q6: Security pass

```text
Security review of [route, module or diff]. READ ONLY: that code plus docs/SECURITY_AND_PRIVACY.md §4.
Check: ownership check on every user-owned route; input validation and size limits; upload handling; secrets handling; logging of personal data; prompt injection through CV, job description and transcripts; error messages leaking internals; rate limits on expensive endpoints.
Output: findings table (severity, location, risk, fix). For each high finding, write a failing test first. Do not refactor unrelated code.
```

## Q7: Docs sync

```text
The code now differs from the docs. READ ONLY: the diff since [commit or date], and the docs sections that mention the changed behavior (name them before editing).
Update only those sections so docs/ matches the code: endpoints, schemas, state fields, limits, environment variables.
If the code contradicts a design decision in docs/, do NOT edit the docs: list the contradiction and ask me which one is right.
Report: sections changed, one line each.
```

## Q8: Handoff summary (end a long session cheaply)

```text
Write a handoff note of at most 15 lines for the next session:
- Task and current status.
- Files changed (paths only).
- Decisions made and why (max 5).
- What is not done yet.
- Commands to run the relevant tests.
- Open questions for me.
No code, no history.
```

Paste the note as the first message of the new session, followed by the next task prompt.

## Q9: Dependency request

```text
You want to add [package]. Answer in 6 lines before installing anything:
what it is used for, which existing dependency or standard-library feature was considered, why it is not enough, maintenance status (last release, activity), license, and what would have to be written by hand without it.
Wait for my approval.
```

## Q10: Rewrite a vague request into a task prompt

```text
Turn my request below into a task prompt using the fields READ ONLY, GOAL, IN SCOPE, OUT OF SCOPE, CONSTRAINTS, DONE WHEN. Use paths and section numbers from docs/. Keep it under 20 lines. Do not implement it.
My request: [paste]
```

---

## When to use which

| Situation | Prompt |
|---|---|
| Starting any task | Q0, then the phase task prompt |
| A task is finished | Q1, then Q4 if tests feel thin |
| Code feels heavy or repetitive | Q2 |
| A test or feature fails | Q3 |
| Before touching auth, uploads or deletion | Q6 |
| LLM bills or latency look high | Q5 |
| Contracts changed | Q7 |
| Session is getting long | Q8 |
| The agent wants a new library | Q9 |
| You only have a rough idea | Q10 |
