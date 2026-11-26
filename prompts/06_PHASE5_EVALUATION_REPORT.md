# 06: Phase 5, Evaluation and Report

Goal: evidence-based, qualitative feedback per answer and a final report, produced without slowing the interview.

Design references: `docs/EVALUATION_AND_TESTING.md` §2-§6, `docs/API_DESIGN.md` §8, `docs/ARCHITECTURE.md` §5, `docs/DATABASE_DESIGN.md` §2 (`answer_evaluations`, `interview_reports`).

Vocabulary is fixed everywhere (API, database, UI, prompts):

- Levels: `not_demonstrated`, `partially_demonstrated`, `solid`, `strong`.
- Technical dimensions: `technical_correctness`, `relevance`, `completeness`, `reasoning`, `structure`.

Runtime prompts: `08_RUNTIME_LLM_PROMPTS.md` §5-§6.

---

## Task 5.1: Rubrics as data

```text
TASK 5.1: Rubric definitions
READ ONLY: docs/EVALUATION_AND_TESTING.md §2-§4
GOAL: Rubrics stored as plain data (Python dict or JSON file), versioned, one per interview type.
IN SCOPE:
- technical-practice-v1 (five dimensions above), behavioral-practice-v1 (situation, task, action, result, reflection), hr-practice-v1, situational-practice-v1.
- For each dimension: a short description and one-line descriptors for each of the four levels.
- A function that returns the rubric for an interview type and the version string.
OUT OF SCOPE: LLM calls, weighted numeric scores.
CONSTRAINTS: No numeric 0 to 100 score anywhere. Data file, not code branches.
DONE WHEN: Tests: every rubric has every level descriptor; unknown type raises a clear error.
```

## Task 5.2: Background answer evaluation

```text
TASK 5.2: Evaluate one answer
READ ONLY: prompts/08_RUNTIME_LLM_PROMPTS.md §5, docs/EVALUATION_AND_TESTING.md §4, backend/app/services/llm/
GOAL: After the next turn has been returned, evaluate the confirmed answer and store it.
IN SCOPE:
- EvaluationOutput Pydantic schema (dimension name, level, evidence[], improvement, limitations[]) with validators: level in the four values, dimension in the rubric, evidence required for every level above not_demonstrated.
- A background task started after /answers returns (FastAPI BackgroundTasks is enough; no queue).
- Store in answer_evaluations with rubric_version, prompt_version, model_name, status (ok, unavailable, failed); unique(answer_event_id, rubric_version).
- Evaluation input: question, expected_concepts, rubric, confirmed transcript. Nothing else.
OUT OF SCOPE: retries via a job system, reference-answer library, calibration UI.
CONSTRAINTS:
- Never block or fail the interview if evaluation fails; mark status and move on.
- If the transcript is empty or the question ambiguous, store status "unavailable" without calling the model when possible.
- Record token usage per call.
DONE WHEN: Mocked tests: valid evaluation stored; evidence missing -> retried -> status failed; empty transcript -> unavailable with no LLM call; evaluation failure does not affect /answers.
```

## Task 5.3: Final report

```text
TASK 5.3: Report generation
READ ONLY: prompts/08_RUNTIME_LLM_PROMPTS.md §6, docs/API_DESIGN.md §8, backend/app/models/
GOAL: One call at session end that builds the report from stored evaluations.
IN SCOPE:
- Report node or service: waits briefly for pending evaluations (bounded), then builds the input from stored evaluation rows only, not from raw transcripts.
- Report schema: overall summary, strengths, improvement areas, per-question summary with levels and evidence, suggested practice topics, limitations (includes "AI-generated, advisory" and which transcript was used).
- GET /interviews/{id}/report; store in interview_reports.
- Partial report when some evaluations are unavailable; list which.
OUT OF SCOPE: PDF export, charts, trend analysis across sessions.
CONSTRAINTS: One LLM call. No hiring language, no employability claims, no accent or emotion comments (validator checks and a prompt rule).
DONE WHEN: Mocked tests: full report; report with missing evaluations; forbidden-claim phrases rejected by the output validator.
```

## Task 5.4: Reliability check script

```text
TASK 5.4: Variance and agreement script
READ ONLY: docs/EVALUATION_AND_TESTING.md §6
GOAL: A script (not part of the app) that measures how stable evaluations are.
IN SCOPE: tools/eval_variance.py: for a small JSON file of (question, expected_concepts, answer, human_level), evaluate each answer N times and print per-dimension agreement with the human label and the share of runs that disagree with each other.
OUT OF SCOPE: building the dataset (I will provide it), UI.
CONSTRAINTS: Costs tokens: print the estimated token use before running and require a --yes flag.
DONE WHEN: Runs on a 3-answer sample with a fake provider in a test; real run documented in the report format with measured numbers only.
```

## Exit gate

Every feedback claim has evidence or is marked as a suggestion, missing evidence is never treated as proof of incompetence, repeated-run variance is measured, and no accent, emotion, appearance or personality scoring exists anywhere.
