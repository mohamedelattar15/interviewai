# InterviewAI: LLM Usage, Performance and Cost

This document defines how the application calls the LLM, measures performance and controls usage. Costs are estimates, not guarantees. Model names and prices below were checked on 2026-11-24; recheck the [official DeepSeek pricing page](https://api-docs.deepseek.com/quick_start/pricing/) before deployment and store the price schedule used for each estimate.

## 1. Provider and model configuration

DeepSeek is the initial hosted text provider. Its API is paid by token usage; the application may be free for candidates while the operator pays the API and hosting costs. Do not describe the service as having zero operating cost unless all third-party usage is actually covered by a no-cost allowance.

- Use the current model identifiers from official documentation. At the time this document was reviewed, the pricing page lists `deepseek-flash` and `deepseek-v4-pro`; legacy aliases may be accepted but can map to changed model versions.
- Keep model identifiers, provider URL, timeouts, token caps and a dated price schedule in server-side configuration.
- Never expose API credentials in the browser or admin UI.
- Keep the provider behind an `LLMProvider` interface so it can be replaced without changing interview logic.
- Use Flash for the initial prototype. Move a specific task to a stronger model only after quality evaluation justifies its extra cost and latency.

## 2. Model roles

| Task | On critical path? | Initial model | Notes |
|---|---|---|---|
| Parse CV into structured profile | No | Flash | Run once; remove direct identifiers and let the user review the result |
| Analyze job description | No | Flash | Run once per job description |
| Build interview plan | No | Flash | Run once per session |
| Decide follow-up / next question | Yes | Flash | Short prompt and bounded output; use the lowest practical latency |
| Evaluate one answer | No | Flash | Background task after the next turn is returned |
| Generate final report | No | Flash | Consider a stronger model only if reviewed quality results warrant it |

Avoid repeating full CVs, job descriptions or interview history in every call. Keep a compact, privacy-minimized context and send only the fields needed for the current task.

## 3. Structured output and retries

- Request JSON with a concrete example shape and validate every response with Pydantic.
- Send `temperature=0` on structured calls: the provider can otherwise return the right keys with invented values (observed on `deepseek-flash`), which fails validation.
- On a validation failure, retry with the same prompt plus the validation error, up to three attempts, then return `LLM_BAD_OUTPUT` instead of a generic outage.
- Set input-length and output-token limits on every call.
- Retry only bounded, transient or invalid-output failures. Record each attempt separately and enforce a maximum call count per session.
- Never let model output decide authorization, file access, quotas or database operations.
- Treat CVs, job descriptions and transcripts as untrusted data.
- Record prompt version and model identifier for evaluations and reports.

## 4. Cost estimate per session

### Planning token assumptions

| Call | Count | Input tokens each | Output tokens each |
|---|---:|---:|---:|
| Plan | 1 | 3,000 | 1,500 |
| Follow-up decision | 8 | 2,000 | 300 |
| Answer evaluation | 8 | 2,000 | 600 |
| Final report | 1 | 6,000 | 2,000 |

Total: approximately 41,000 input tokens and 11,000 output tokens. These are placeholders to replace with measured usage from the Phase 0 spike.

### Example using the published Flash rates

The official page currently lists Flash input and output rates that vary by cache status and peak/off-peak periods. For a conservative illustration, assume no cache hit and peak rates of $0.30 per million input tokens and $1.20 per million output tokens:

```text
input:  41,000 x $0.30 / 1,000,000 = $0.0123
output: 11,000 x $1.20 / 1,000,000 = $0.0132
total:                                  $0.0255 per session
```

This is roughly 2.6 US cents per session before retries, taxes, hosting and storage. Off-peak rates or cached input may lower the model charge. Prices can change, so the dashboard must calculate estimates from a dated configuration snapshot and must not present estimates as provider invoices.

### Other operating costs

- Browser speech may have no direct API charge, but support and recognition behavior vary by browser; some recognition services process audio remotely.
- Local development services may have no hosting bill, but a public deployment needs hosting, a database, backups, storage and possibly a domain. Free tiers can change or impose limits.
- CV parsing should use local/open-source tooling in the initial scope; any paid OCR or speech service requires separate cost and privacy review.

## 5. Usage limits and cost controls

- Set maximum questions, follow-ups, session duration, input length, output tokens and LLM calls per session.
- Add per-user daily session and rate limits.
- Enforce monthly/operator hard ceilings in the backend before starting new paid model calls. Alerts alone do not stop spend.
- Reserve a conservative maximum estimated cost atomically before each call, then reconcile it with provider-reported usage. A simple check-then-call can overshoot the ceiling when requests run concurrently.
- Keep `DEEPSEEK_API_KEY` server-side, monitor provider balance, and configure a recoverable error when the ceiling or provider balance is reached.
- Do not silently change provider or model in the middle of a session.

## 6. LLM observability page

Add an authenticated, administrator-only page named **LLM Observability**. It is an operations tool, not a candidate feature. It must never return API keys, prompts, model responses, CV content or full transcripts.

### Summary metrics

- total calls and sessions by selected time range;
- input, output and cached-input tokens when the provider reports them;
- estimated API cost by model, task and day, using the price schedule effective for each call;
- median and p95 latency, both end-to-end per model call and for answer-submission-to-next-turn;
- success, timeout, invalid-JSON, retry and provider-error rates;
- calls and spend by task: plan, decision, evaluation, report and CV parsing.

### Filters and detail

Allow filtering by time range, model, task, status and language. A request row may show timestamp, opaque request ID, pseudonymous user/session reference, task, model, prompt version, token counts, attempt number, latency, status/error category and estimated cost. Do not show content payloads. Apply a defined retention period to request-level usage rows; retain only necessary aggregates longer where policy allows.

### Access and enforcement

- Protect the page and its API with an explicit administrator role and audit access to detailed records.
- Candidate `/usage` remains scoped to the authenticated candidate and shows only their own usage if that feature is retained.
- Make hard quotas and rate limits backend-enforced; the dashboard reports their state but does not change live provider/model settings. Change limits and model configuration through controlled server-side configuration and deployment. Do not offer an API-key editor in the browser.
- Aggregate data by default and avoid exposing individual usage where it is not needed for support.

## 7. Data captured for metrics

For each call, record only operational metadata: provider, model, task, prompt version, opaque request ID, pseudonymous user/session references where needed, attempt, start/end time or duration, status/error category, provider-reported token usage, cached-token counts if available, and the price-schedule version used for the estimate. Never persist prompt or response text in usage records or ordinary logs.

Provider usage fields may be absent on errors or differ by API/model. Represent unknown values as unknown; do not invent token counts. Keep request-level metric retention aligned with deletion and privacy policy.

## 8. Fallback and quality checks

- On provider failure, keep the last durable checkpoint and return a recoverable error.
- Compare model evaluations with human-reviewed examples; measure repeated-run variance and test English and French separately.
- Re-run a fixed regression set after model, prompt or rubric changes.
- Use the observability page to locate latency or cost regressions; do not infer quality from token counts alone.
