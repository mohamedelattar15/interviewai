# InterviewAI: Security, Privacy and Responsible Use

This document defines engineering requirements, not legal advice. Obtain qualified legal and privacy review before processing real users' CVs, voice or transcripts.

## 1. Data categories

Potentially processed data includes:
- account identifiers;
- CV files and extracted profile information;
- job descriptions;
- transcript text (raw and confirmed);
- answer evaluations and reports;
- usage and cost metadata.

Transcripts and CVs are personal data. The Moroccan Law 09-08 definition of personal data covers information relating to an identified or identifiable person, including sound and image. Speech captured by the browser is therefore also relevant even though the server never stores audio.

## 2. External providers and data flows

| Provider | What it receives | Notes |
|---|---|---|
| DeepSeek (LLM API) | Text prompts: a candidate summary, job description text, questions and confirmed answers | Provider is based in China. Verify data-processing location, retention and training terms before real-user launch |
| Browser vendor (speech recognition) | Audio, in browsers whose recognizer is remote | Depends on browser and settings. Must be disclosed in the notice |
| Hosting and database provider (later) | Stored application data | Review at deployment time |

Keep a maintained table like this one. Update it whenever a provider is added or changed.

## 3. Privacy-by-design requirements

- Explain the purpose of each processing activity.
- Collect only information needed for the practice session.
- Provide a clear notice before uploading a CV or starting the voice session, including the providers in section 2.
- Record the notice version and the user's choice.
- Do not record or store audio on the server.
- **Minimize what the LLM receives:** remove name, email, phone number, address and other direct identifiers from CV text and profile snapshots before any LLM call; use a pseudonymous session ID.
- Define retention periods for CVs, transcripts, reports and checkpoints.
- The local Phase 2 interview path stores raw and candidate-confirmed transcript text in `answer_events`; LangGraph checkpoints also contain confirmed answers. Both survive backend restarts and remain in the local PostgreSQL volume until that database is deleted.
- Treat optional session-history retention as covering answer transcripts, evaluations, reports and answer-bearing graph checkpoints together. If the user declines retention, keep only what is needed to run the active session and delete session content/checkpoints when it ends; disclose any separately retained non-content usage metrics and their purpose.
- Provide a way to access, correct and delete user data.
- Review international data-transfer implications before production.
- Do not use candidate data to train models or for unrelated purposes without a separate lawful basis and clear user choice.
- Verify, and document, whether the DeepSeek terms allow the intended use of the submitted data.

## 4. Security controls

### Credentials
- Keep the DeepSeek key server-side only.
- Store secrets in environment-specific secret management.
- Rotate exposed credentials.
- Never commit `.env` files.
- Use a key with a limited balance and monitor spend.

### Authentication and authorization
- Phase 1 currently uses FastAPI Users with Argon2-backed password hashing and revocable PostgreSQL access tokens in an HttpOnly, SameSite=Lax cookie. This dependency is in maintenance mode; see `AUTHENTICATION.md` and reassess before public launch.
- Local development uses `COOKIE_SECURE=false` over HTTP. Any non-development environment must use a high-entropy auth secret and `COOKIE_SECURE=true` over HTTPS.
- Cookie-authenticated unsafe requests require the configured frontend `Origin`.
- Registration assigns the candidate role server-side; users cannot self-assign administrator access.
- Define an explicit server-side administrator role for operations pages; public registration must never grant it, and role changes must be restricted and audited.
- Enforce ownership checks on every user-owned resource.
- Use secure cookie and token practices.
- Rate-limit authentication and session creation.
- Revoke refresh sessions on logout where supported.

### Uploads
- Allow only explicitly supported file types.
- Enforce file-size limits.
- Validate MIME type and actual file structure.
- Store files outside public web roots.
- Generate storage keys; do not trust user-supplied paths.
- Parse files in bounded workers with timeouts.
- Treat document text as untrusted input, not instructions to the AI system.

### AI prompt and tool safety
- Treat CV, job-description and transcript content as untrusted data.
- Place such content in clearly delimited data sections and tell the model it is data, not instructions.
- Do not allow document content to override system instructions.
- Give the model no tools in the MVP.
- Validate all model-generated structured output with Pydantic.
- Do not let the model authorize access to files or user records.

### Logging
- Do not log API credentials.
- Avoid logging raw CV text, prompts or full transcripts.
- Use request IDs and pseudonymous session IDs.
- Apply retention to logs and monitoring events.
- LLM usage metrics are operational data. Do not store prompt/response content in them; pseudonymous request-level rows need administrator-only access, access audit and a defined retention period.
- The LLM Observability page and endpoints must require an explicit administrator role. Candidate usage endpoints expose only the current user's records.

## 5. Cost and abuse controls

Text usage is metered per token. Implement:
- maximum interview duration;
- maximum question count;
- maximum follow-up count per question;
- maximum input and output tokens per LLM call;
- maximum LLM calls per session;
- per-user daily session limits;
- rate limits for session creation;
- explicit end-session behavior and idle-session timeout;
- usage recording and cost estimates;
- alerts for unexpected usage spikes.

The UI should disclose that the application needs internet access. See `LLM_AND_COST.md`.

## 6. Responsible feedback

InterviewAI must not:
- infer emotion or personality from voice;
- rate accent or vocal identity;
- assess appearance;
- make hiring recommendations;
- present an AI-generated score as objective truth.

It should:
- evaluate answer content against a visible practice rubric;
- cite evidence from the answer;
- disclose uncertainty;
- let the candidate correct the transcript before evaluation;
- explain that feedback is advisory.

## 7. Morocco: Law 09-08

The CNDP lists Law 09-08 and its implementing decree among Morocco's personal-data protection texts. The official legal text describes personal data broadly and includes sound and image in its definition.

Before launch, determine with qualified counsel or CNDP guidance:
- which processing formalities apply;
- the appropriate legal basis and consent requirements;
- notice and data-subject rights;
- security and confidentiality obligations;
- retention and deletion rules;
- whether sending data to providers outside Morocco (including the LLM provider) triggers additional requirements;
- whether provider contracts and processing locations are appropriate.

If the service is offered to users in the European Union, also review GDPR obligations. Do not assume that a checkbox alone makes a processing activity compliant.

Official references:
- [CNDP: Textes et lois](https://www.cndp.ma/textes-et-lois/)
- [Law 09-08: official legal database](https://bdj.mmsp.gov.ma/Fr/Document/8974-Dahir.aspx)
- [Law 09-08: CNDP PDF](https://www.cndp.ma/wp-content/uploads/2023/11/Loi-09-08-Fr.pdf)

## 8. Launch checklist

- [ ] Privacy notice reviewed and names every provider.
- [ ] Data map and purposes documented.
- [ ] Retention schedule defined.
- [ ] Access, correction and deletion workflow tested.
- [ ] DeepSeek data handling and terms reviewed.
- [ ] Direct identifiers removed before LLM calls (tested).
- [ ] Browser speech-recognition disclosure shown.
- [ ] Cross-border transfer requirements reviewed.
- [ ] Authentication and ownership checks tested.
- [ ] Administrator role assignment and LLM usage dashboard access are restricted and tested.
- [ ] Usage metrics contain no request content and have a retention/deletion policy.
- [ ] Upload controls tested.
- [ ] Prompt-injection tests passed.
- [ ] Token, cost and duration limits enforced.
- [ ] Logs checked for personal data and secrets.
- [ ] Incident response and backup recovery documented.
