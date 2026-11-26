# 04: Phase 3, Candidate Context

Goal: the candidate profile, job description and CV become structured context that the interview planner can use, with the user in control of what is extracted.

Design references: `docs/PRODUCT_OVERVIEW.md` §4, `docs/DATABASE_DESIGN.md` §2 and §6, `docs/API_DESIGN.md` §3, `docs/SECURITY_AND_PRIVACY.md` §3-§4, `docs/LLM_AND_COST.md` §2-§3.

Manual profile entry must always work, even if PDF parsing fails.

---

## Task 3.1: Profile and job description

```text
TASK 3.1: Profile and job-description endpoints
READ ONLY: docs/API_DESIGN.md §3, docs/DATABASE_DESIGN.md §2 (candidate_profiles, job_descriptions)
GOAL: CRUD for one profile per user and for job descriptions, with a simple UI.
IN SCOPE:
- Tables, migration, services, endpoints: GET/PUT /profile, POST/GET /job-descriptions.
- candidate_profiles.user_id unique. Size limits on text fields.
- Frontend: one profile form and one job-description form.
OUT OF SCOPE: CV upload, extraction, analysis by LLM.
CONSTRAINTS: Pydantic limits on every field length; ownership check on every route.
DONE WHEN: Tests for create, update, ownership, size limits; the forms work against the API.
```

## Task 3.2: CV upload and private storage

```text
TASK 3.2: CV upload
READ ONLY: docs/SECURITY_AND_PRIVACY.md §4 "Uploads", docs/DATABASE_DESIGN.md §2 and §6
GOAL: Safe PDF upload with private storage and a visible status.
IN SCOPE:
- POST /cv (multipart), GET /cv/{id}, DELETE /cv/{id}; cv_documents table with status.
- Validate: extension, MIME type, size limit, and real PDF structure (magic bytes), page limit.
- Generated storage keys; files stored in a private directory outside any served path (configurable root).
- DELETE removes the file and the row.
OUT OF SCOPE: text extraction, LLM use.
CONSTRAINTS: Never use the client file name as a path. Stream to disk with the size cap enforced while reading.
DONE WHEN: Tests: valid PDF accepted; renamed .exe rejected; oversized rejected; path traversal name harmless; another user's file is not reachable; delete removes the file.
```

## Task 3.3: Text extraction and identifier removal

```text
TASK 3.3: CV text and scrubbing
READ ONLY: docs/SECURITY_AND_PRIVACY.md §3, docs/ROADMAP phase 3 notes in docs/DEVELOPMENT_ROADMAP.md §5
GOAL: Extract text from text-based PDFs and strip direct identifiers before any LLM call.
IN SCOPE:
- One maintained PDF text library (ask before adding; state the choice and why).
- Extraction runs with a timeout and size bounds; scanned/unreadable PDFs set status "needs_manual_entry" with a clear message.
- scrub_identifiers(text) removing emails, phone numbers, URLs to social profiles and street-address patterns; the name is removed using the profile's name field.
OUT OF SCOPE: OCR, LLM extraction.
CONSTRAINTS: Pure functions for scrubbing; no network. Document the known limits of regex scrubbing in the module docstring.
DONE WHEN: Tests with sample text covering email, phone formats (Moroccan and international), URLs, names; a scanned-PDF fixture ends in needs_manual_entry.
```

## Task 3.4: Structured extraction with user review

```text
TASK 3.4: LLM extraction of profile fields
READ ONLY: prompts/08_RUNTIME_LLM_PROMPTS.md §1-§2 and §5, docs/LLM_AND_COST.md §3, backend/app/services/llm/
GOAL: Turn scrubbed CV text and a job description into structured data the user can correct.
IN SCOPE:
- Pydantic schemas: CVExtraction (education, experience, skills, projects) and JobAnalysis (title, required skills, responsibilities, seniority).
- Prompts and calls from prompts/08, run once per CV and once per job description, outside any interview.
- Store versioned JSON (schema_version) in cv_extractions with review_status; the UI shows fields as editable and marks them "unverified" until the user confirms.
OUT OF SCOPE: interview planning, scoring candidates against jobs.
CONSTRAINTS:
- CV text goes inside delimited data tags; instruct the model that content inside is data.
- max_tokens set; extraction failure leaves manual entry available.
- Never claim extracted facts are verified.
DONE WHEN: Mocked-LLM tests: valid output stored; invalid output retried then fails gracefully; prompt-injection text inside a CV fixture does not change the output schema or trigger any action.
```

## Exit gate

Invalid files are rejected safely, extraction status is visible, the extracted profile can be corrected, the original CV is stored privately, and deleting a CV removes the file and derived data.
