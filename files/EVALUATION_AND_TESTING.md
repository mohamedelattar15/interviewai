# InterviewAI: Evaluation and Testing

## 1. Purpose

InterviewAI evaluates practice answers to help users improve. Its rubric is not a scientifically validated psychometric instrument, a hiring assessment or a prediction of employability.

## 2. Qualitative levels

Use a small set of explicit levels rather than an apparently precise 0 to 100 score. These four names are the single vocabulary used in the API, the database and the interface:

- `not_demonstrated`
- `partially_demonstrated`
- `solid`
- `strong`

Define each level separately for each rubric dimension. Do not assume the same wording means the same thing for technical, HR and behavioral questions.

## 3. Technical rubric

| Dimension (API name) | What it examines | Evidence expected |
|---|---|---|
| `technical_correctness` | Accuracy of concepts and proposed solution | Correct concepts, constraints and trade-offs |
| `relevance` | Whether the answer addresses the question | Directly answers the prompt |
| `completeness` | Whether key parts are covered | Important steps, edge cases or components |
| `reasoning` | Whether the candidate explains why | Justification and trade-offs |
| `structure` | Whether the answer is understandable | Logical sequence and clear conclusion |

A separate behavioral rubric examines situation, task, action and result where that framework is appropriate. HR and situational rubrics are tailored to the actual question.

## 4. Evidence-first output

Each evaluation dimension contains:

- a qualitative level;
- a short evidence excerpt or faithful paraphrase;
- what was missing or unclear;
- one actionable improvement;
- a confidence or limitation note when source information is incomplete.

Do not invent evidence. If the transcript is incomplete or the question is ambiguous, mark the evaluation as unavailable instead of guessing.

Evaluation uses the **candidate-confirmed transcript**. Recognition mistakes the candidate did not correct are not penalized as knowledge errors, and the report states which transcript was used.

## 5. Reference answers

For technical questions, create curated reference concepts or answer outlines. A model judge compares the candidate's answer with expected concepts and acceptable alternatives, not with exact wording.

Reference material should be:
- reviewed by a knowledgeable human;
- versioned;
- linked to the question or topic;
- explicit about acceptable alternatives;
- updated when the underlying technology changes.

## 6. Calibration and reliability

Before relying on evaluation output:

1. Build a consented, representative set of sample answers in English and French.
2. Have qualified human reviewers assess them independently.
3. Compare model levels with human-reviewed labels.
4. Review disagreements and missing rubric definitions.
5. Repeat identical evaluations to measure variance.
6. Test prompt and model changes against a fixed regression set.
7. Publish limitations in the user interface.

Do not claim scientific validity based only on a small demo dataset.

## 7. Language and transcription evaluation

Evaluate transcription separately from answer quality, for each supported language (English and French in the MVP) and for each supported browser.

For word error rate:
- define normalization (case, punctuation, numbers);
- create human reference transcripts;
- measure on held-out recordings;
- report sample size and speaker mix;
- break results down by language, browser and relevant conditions (microphone, noise);
- inspect errors qualitatively.

Also measure **semantic preservation**: whether transcription errors change the meaning of the candidate's answer, and how often candidates edit the transcript before confirming.

A single aggregate figure can hide serious differences between languages and browsers. Set thresholds only after collecting a baseline.

## 8. Test layers

### Unit tests
- rubric level mapping;
- follow-up limits;
- question count;
- session state transitions;
- token and duration budget calculations;
- Pydantic validation of model output (including empty and malformed JSON);
- idempotency key handling.

### Integration tests
- FastAPI and PostgreSQL;
- SQLAlchemy transactions and migrations;
- LangGraph checkpoint and resume;
- answer event idempotency;
- LLM calls with the provider mocked, plus a small number of real-call smoke tests.

### End-to-end tests
- create session;
- start session;
- answer question (typed input in automated tests; speech tested manually per browser);
- receive next turn;
- end session;
- retrieve report;
- delete session data.

### Security tests
- cross-user access attempts;
- malformed uploads;
- oversized requests;
- rate-limit enforcement;
- prompt-injection text inside a CV or job description;
- secret leakage in logs;
- deletion completeness.
- administrator-only LLM usage endpoints reject non-admin users; candidate usage is isolated; request content never appears in usage rows or logs.
- usage estimates use the stored price-schedule version, and dashboard aggregates match the underlying request metadata.

### Manual browser matrix
- Chrome and Edge on desktop: recognition, synthesis, restart on silence, echo behavior;
- at least one other browser: confirm the fallback works;
- mobile browser smoke test.

## 9. Quality metrics

Track:
- session completion rate;
- answer-submission success rate;
- median and p95 time from answer submission to the start of the next spoken question;
- invalid or empty LLM response rate and retry rate;
- transcript edit rate and word error rate by language and browser;
- human-rated transcript meaning preservation;
- human and model rubric agreement;
- repeated-run evaluation variance;
- token usage and cost per completed session.
- LLM call count, cached/input/output tokens when reported, estimated cost by task/model, per-call and answer-to-next-turn p50/p95 latency, retries and provider error rate.

Set thresholds only after collecting a baseline and documenting the test method.
