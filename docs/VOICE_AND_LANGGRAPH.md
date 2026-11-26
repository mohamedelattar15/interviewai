# InterviewAI: Voice Layer and LangGraph Integration

This is the most technically sensitive part of InterviewAI. Validate it with a small prototype before implementing the full product.

## 1. Non-overlapping responsibilities

| Browser voice layer | LangGraph + DeepSeek |
|---|---|
| Microphone access | Interview plan |
| Speech-to-text | Question selection |
| Text-to-speech | Follow-up decision |
| Transcript review and editing | Structured interview state |
| Typed-answer fallback | Answer evaluation |
| Browser capability checks | Final report |

FastAPI coordinates both. The browser never decides the interview path. LangGraph never touches audio.

## 2. Recommended first prototype (Phase 0)

Build one vertical slice:

1. FastAPI creates an interview with one predefined question.
2. The browser reads the question aloud with speech synthesis.
3. The candidate answers; the browser transcribes with speech recognition.
4. The candidate confirms the transcript with a Done button.
5. The browser submits the answer event to FastAPI.
6. FastAPI resumes a small LangGraph graph.
7. The graph calls DeepSeek once and returns a follow-up or the next question.
8. The browser reads the new question aloud.
9. The loop completes for at least three turns, in both English and French.

Do not begin CV parsing, dashboards or other languages before this works.

## 3. Voice provider interfaces

Keep every speech engine behind two interfaces so it can be replaced.

```ts
export interface SpeechInput {
  isSupported(language: string): boolean;
  start(language: string): void;
  stop(): void;
  onPartial(cb: (text: string) => void): void;
  onFinal(cb: (text: string) => void): void;
  onError(cb: (code: string) => void): void;
}

export interface SpeechOutput {
  hasVoice(language: string): boolean;
  speak(text: string, language: string): Promise<void>;
  cancel(): void;
}
```

The MVP implementation wraps the browser Web Speech API. A later implementation could stream audio chunks to a server-side recognizer or use a different synthesis engine without changing the interview logic.

## 4. Browser speech behavior to handle

- **Support check:** before the interview starts, verify that recognition exists and that a voice exists for the selected language. If not, offer typed answers.
- **Language codes:** map the interview language to a recognition language tag (for example `en-US`, `fr-FR`) and a synthesis voice.
- **Auto-stop:** recognition can end on silence or a time limit. Restart it while the candidate is still answering and keep the accumulated text.
- **Echo:** stop recognition while the interviewer is speaking, and use headphones where possible, so the microphone does not capture the synthesized voice.
- **Permissions:** handle a denied microphone permission with a clear message and the typed fallback.
- **Transcript review:** always show the transcript in an editable field before submission. Store both the raw and the confirmed text.
- **Privacy:** some browsers send recognition audio to a remote service. The notice shown before the first session must say so.

## 5. Answer boundary and latency

The next interviewer turn cannot be chosen until the answer has been received and processed.

Keep the critical path short:

- keep the interview plan and candidate summary in graph state, not re-parsed for each answer;
- send the decision call only the current question, the confirmed answer and a compact summary of progress;
- use one small model call with a bounded `max_tokens`;
- require each follow-up to be one concise question about one point; do not bundle questions or assume context the candidate did not provide;
- do not use extended reasoning on this path;
- run the detailed evaluation of the answer after the turn has been returned;
- generate the full report only at session completion;
- set model timeouts and retry limits.

Latency is recorded per stage (see `ARCHITECTURE.md`). Treat any target as a hypothesis until measured in Phase 0.

## 6. How LangGraph controls the interview

Treat the graph as the source of truth for progression. The browser only plays what the backend returns.

1. LangGraph produces a structured `InterviewerTurn`.
2. FastAPI validates it and persists the decision.
3. FastAPI returns it to the browser.
4. The browser speaks it.
5. The candidate answers and confirms.
6. FastAPI validates the answer event and resumes the graph.
7. LangGraph returns the next `InterviewerTurn`.

```python
from typing import Literal
from pydantic import BaseModel

class InterviewerTurn(BaseModel):
    turn_id: str
    question_id: str
    kind: Literal["opening", "question", "follow_up", "closing"]
    text: str
    language: Literal["en", "fr"]
```

## 7. LangGraph human-input pause/resume

A candidate's answer is external input. LangGraph can pause at a node using `interrupt()` and resume with `Command(resume=...)`, backed by a checkpointer and a stable `thread_id`.

Illustrative interface:

```python
from typing import TypedDict
from langgraph.types import interrupt

class InterviewState(TypedDict):
    interview_id: str
    thread_id: str
    current_question_id: str
    current_question: str
    candidate_answer: str | None
    next_turn: dict | None
    question_index: int
    max_questions: int
    follow_up_count: int

def receive_candidate_answer(state: InterviewState):
    answer = interrupt({
        "kind": "candidate_answer_required",
        "question_id": state["current_question_id"],
        "question": state["current_question"],
    })
    return {"candidate_answer": answer}
```

Resume from the service layer:

```python
from langgraph.types import Command

result = graph.invoke(
    Command(resume={"transcript": answer_text, "answer_event_id": event_id}),
    config={"configurable": {"thread_id": thread_id}},
)
```

This is an interface sketch, not a production implementation. Validate the exact installed LangGraph version and persistence package. The same `thread_id` must be used for the resume operation. Code before an interrupt can run again after resumption, so external side effects must be idempotent.

## 8. Persistence strategy

Use PostgreSQL for application data and graph checkpoints. This reduces the number of persistence paths to maintain.

- Isolated unit tests may use an in-memory checkpointer.
- Local full-stack development should use PostgreSQL just like staging.
- Do not use SQLite in one environment and PostgreSQL in another.

## 9. Suggested graph

The graph returns a turn; it does not "send" anything to the browser.

```mermaid
flowchart TD
    START([Start]) --> LOAD[Load candidate and role context]
    LOAD --> PLAN[Build interview plan]
    PLAN --> Q[Prepare current question turn]
    Q --> WAIT[Wait for confirmed candidate answer]
    WAIT --> DECIDE[Decide: follow-up, next question or end]
    DECIDE -->|Follow-up, within limit| FOLLOW[Return follow-up turn]
    DECIDE -->|Next question| Q
    DECIDE -->|End| REPORT[Generate final report]
    FOLLOW --> WAIT
    REPORT --> END([Save and finish])
```

Answer evaluation is not a node on this path. It is triggered by FastAPI after the turn is returned and writes to `answer_evaluations`. The report node reads the stored evaluations.

## 10. State design

Keep state compact and structured. Never store audio in graph state.

Recommended fields:

- `interview_id`, `thread_id`
- `candidate_profile_snapshot` (without direct identifiers)
- `job_description_snapshot`
- `language`, `interview_type`, `difficulty`
- `interview_plan`
- `current_question_id`, `current_question`
- `question_index`, `max_questions`, `follow_up_count`
- `answer_event_id`, `candidate_answer`
- `progress_summary`
- `final_report`
- `status`

Persist large files separately and reference them by ID.

## 11. Upgrade path

If the browser speech approach proves insufficient:

1. Replace `SpeechInput` with a server-side recognizer (short audio chunks uploaded per answer).
2. Replace `SpeechOutput` with a higher-quality synthesis engine.
3. If budget exists and free-flowing conversation matters, add a real-time voice provider as a third implementation, with the backend still deciding the interview path.

None of these changes should alter the LangGraph workflow or the API contract.

## 12. Prototype acceptance criteria

- The interviewer's question is spoken in English and in French.
- The candidate can answer naturally and review the transcript.
- The application receives a confirmed answer event reliably.
- One answer resumes the same LangGraph thread.
- The graph returns a valid `InterviewerTurn` for at least three consecutive turns.
- Invalid or empty LLM output is retried and handled without crashing.
- Retried answer events do not duplicate graph progression.
- Session state survives a backend restart.
- Latency is measured per stage and recorded.
- No LLM key is exposed to the browser.
- Browser support and unsupported-browser fallback are documented.

## References

- [MDN Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
- [DeepSeek API documentation](https://api-docs.deepseek.com/)
- [LangGraph interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts)
- [LangGraph checkpointing](https://langchain-ai.github.io/langgraph/reference/checkpoints/)
