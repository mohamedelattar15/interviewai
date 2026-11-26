# 03: Phase 2, Voice Interface

Goal: a reliable, bounded voice interview screen using browser speech APIs, with transcript review and a typed fallback, persisting answer events.

Design references: `docs/VOICE_AND_LANGGRAPH.md` §3-§5, `docs/TECH_STACK.md` §3, `docs/API_DESIGN.md` §6-§7, `docs/DATABASE_DESIGN.md` §2 (`answer_events`).

Known browser limits to design around: uneven recognition support, recognition that stops on silence, voices that depend on the operating system, and remote recognition in some browsers (must be disclosed).

---

## Task 2.1: Speech providers

```text
TASK 2.1: SpeechInput and SpeechOutput hardening
READ ONLY: docs/VOICE_AND_LANGGRAPH.md §3-§4, frontend/services/voice/
GOAL: Production-ready browser implementations behind the two interfaces.
IN SCOPE:
- Capability check returning a typed result per language: { recognition: boolean, voice: boolean, reason?: string }.
- Auto-restart recognition when it ends before the user pressed Done, keeping accumulated text.
- Map interview language en/fr to recognition tags and a chosen voice; fall back to any voice for the language prefix.
- Typed error codes: permission_denied, no_speech, network, unsupported.
OUT OF SCOPE: server-side recognition, custom voices, audio recording.
CONSTRAINTS:
- Wrap the browser API in one small file per interface. No third-party speech library.
- No audio is stored or uploaded by this code.
DONE WHEN:
- Unit tests with a fake SpeechRecognition cover: restart on silence, accumulate text, error code mapping.
- The capability check is unit-tested for supported, no-voice and unsupported cases.
```

## Task 2.2: Interview screen state machine

```text
TASK 2.2: Interview screen
READ ONLY: frontend/services/voice/, docs/API_DESIGN.md §6-§7, docs/VOICE_AND_LANGGRAPH.md §4
GOAL: The interview page driven by one reducer: idle, speaking, listening, reviewing, submitting, error, finished.
IN SCOPE:
- Pre-flight screen: capability check, microphone permission, notice that some browsers send recognition audio to a remote service (text from docs/SECURITY_AND_PRIVACY.md §2), and a notice that this is turn-based.
- Controls: Done, retry listening, mute, switch to typing, end interview.
- Editable transcript field; send transcript_raw and transcript_confirmed with input_method and a client event_id; reuse the same event_id on retry.
- Visible status: question number, whether the interviewer is speaking or listening.
- Stop recognition while speaking so the microphone does not capture the synthesized voice.
OUT OF SCOPE: dashboard, reports, history, visual polish beyond clarity.
CONSTRAINTS: React state/reducer only; no state library; each component under 150 lines.
DONE WHEN:
- Reducer tests cover every transition including error recovery and double-submit prevention.
- Component test: Done is disabled while submitting; a retry reuses the event_id.
```

## Task 2.3: Persist answer events and bound the session

```text
TASK 2.3: Backend answer persistence and limits
READ ONLY: docs/DATABASE_DESIGN.md §2 and §4, docs/ARCHITECTURE.md §5 and §7, backend/app/services/
GOAL: Replace the spike's in-memory idempotency with database persistence and enforce session bounds.
IN SCOPE:
- Persist answer_events (transcript_raw, transcript_confirmed, input_method, timestamps, event_key unique per session).
- Ownership check on every interview route.
- Enforce max_questions and duration_limit_seconds on the server; reject answers to ended or expired sessions with the standard error format.
- Same event_key returns the stored response without resuming the graph.
OUT OF SCOPE: evaluation, reports, usage accounting.
CONSTRAINTS: One service module for interviews; routes stay thin.
DONE WHEN:
- Tests: duplicate event_key, expired session, another user's session (404 or 403 per API doc), transcript fields stored as sent.
```

## Task 2.4: Manual browser matrix

```text
TASK 2.4: Browser verification record
READ ONLY: docs/EVALUATION_AND_TESTING.md §8 "Manual browser matrix"
GOAL: A short record of real browser behavior.
IN SCOPE: docs/BROWSER_MATRIX.md (max 40 lines): per browser/OS: recognition works (en, fr), voice available, restart on silence, echo issue, fallback shown. Fill only what I report; mark the rest "not tested".
OUT OF SCOPE: code changes.
```

## Exit gate

Unauthorized users cannot reach another user's session, the voice loop works in the supported browsers, unsupported browsers fall back to typing, retried answers never duplicate, and session duration is bounded.
