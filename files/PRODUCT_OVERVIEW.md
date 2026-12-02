# InterviewAI: Product Overview

## 1. Product vision

InterviewAI is a voice-based interview practice environment. It helps people rehearse interviews in a structured and repeatable way, using their target role and candidate-provided context to make practice more relevant.

The product is designed for **self-practice and learning**, not recruitment, candidate ranking or automated hiring.

## 2. Target users

- Students preparing for internships, final-year projects or first jobs.
- Graduates preparing for entry-level interviews.
- Professionals rehearsing a role change or a technical interview.
- Candidates who want to practise in English or French.

## 3. User problem

Generic interview question lists are easy to find but do not provide a spoken exchange or a consistent review of a candidate's actual answers. InterviewAI aims to connect preparation, spoken practice and actionable feedback in one workflow.

## 4. Core user journey

1. Create an account.
2. Add a CV or manually enter a candidate profile.
3. Paste a job description or describe a target role.
4. Select language, interview category, difficulty and session length.
5. Review the generated interview plan.
6. Start the session: hear each question, answer aloud, review the transcript and confirm.
7. Receive relevant follow-up questions when appropriate.
8. End the session and review the report.
9. Use the improvement suggestions in a later practice session.

## 5. Interaction model

The interview is **turn-based**, not a free-flowing phone call:

- the interviewer's question is read aloud;
- the candidate answers by voice;
- the candidate reviews the transcript and presses a "Done" button;
- the interviewer responds after a short processing delay.

This keeps costs very low and gives the application full control over question selection. The trade-off is less natural pacing and no spontaneous interruption. Users must be told this before they start.

## 6. Scope

### MVP: must have

- Interview setup form.
- CV/JD context input (manual profile entry always available if PDF parsing fails).
- English and French.
- One reliable browser voice flow with typed-answer fallback.
- Transcript review before submission.
- Technical, HR and behavioral interview modes.
- Question progression and bounded follow-ups.
- Persisted session state and transcript text where consented.
- Evidence-based qualitative evaluation.
- Final report and session history.
- Basic authentication and usage limits.

### After MVP

- Higher-quality speech recognition and synthetic voices.
- Modern Standard Arabic and other languages.
- Advanced CV parsing and profile correction.
- More interview categories and specialized question sets.
- Reference-answer libraries.
- Exportable reports and progress comparisons.

### Explicitly out of scope

- Hiring decisions or candidate ranking.
- Employer-side applicant tracking.
- Emotion recognition or personality diagnosis.
- Accent, appearance or vocal-style scoring.
- Claims that a practice score predicts job performance.
- Unreviewed automatic claims about a candidate's factual qualifications.
- Server-side audio recording.

## 7. Differentiation

Potential differentiators to validate through user research:

- Practice tied to a specific CV and job description.
- A voice loop with transcript review, so errors in recognition do not unfairly affect feedback.
- Feedback that points to evidence in the candidate's answer.
- Bounded, adaptive follow-up questions rather than a fixed list.
- Very low running cost, which makes a free or low-price tier realistic.
- User-controlled data retention and transparent limitations.

These are hypotheses. Test them with real users before treating any of them as a proven advantage.

## 8. Success measures

Measure product usefulness rather than employability:

- Percentage of sessions completed without technical failure.
- Median time from answer submission to the next spoken question.
- p95 answer-to-next-question latency and LLM failure/retry rates.
- Percentage of transcripts that candidates accept without major edits.
- User-rated clarity and usefulness of feedback.
- Agreement between independent human reviewers on qualitative evaluation levels.
- Cost per completed practice session.
- Percentage of sessions served within configured operator cost ceilings; candidates are not charged in the MVP.
- Deletion requests completed successfully.

Do not set a transcription accuracy target until the language, corpus, annotation rules and metric are specified.

## 9. Product principles

1. **Candidate control:** users can review and correct profile data and transcripts.
2. **Evidence first:** feedback cites what was or was not present in an answer.
3. **No false certainty:** AI feedback is advisory and may be wrong.
4. **Language fairness:** accent is not a proxy for competence.
5. **Privacy by design:** collect only what is needed and define retention.
6. **Predictable sessions:** question count, duration and cost are bounded.
