# Graph Report - IA Interview  (2026-12-04)

## Corpus Check
- 221 files · ~97,724 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 3, (none) 1, .ini 1)

## Summary
- 1566 nodes · 3933 edges · 88 communities (78 shown, 10 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 196 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6b22ca66`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Interview API and lifecycle
- LangGraph planning and decisions
- Legacy spike and dependencies
- Job workspace and client
- Express practice and history
- Candidate API and persistence
- Profile editing and CV UI
- CI database environment
- Database migration history
- Frontend dependencies and tests
- Usage dashboard and history
- Application views and preferences
- Structured runtime prompts
- Account identity and tokens
- Candidate schemas and adapters
- llm-evaluation — detailed patterns and worked examples
- ORM model relationships
- Simulation history and comparison
- get_settings
- eval_variance.py
- dependencies.py
- Interview speech playback
- usage.py
- CV profiling and normalization
- PDF extraction and timeout
- next
- Authentication and rate limiter
- RecognitionLike
- TypeScript build configuration
- services/candidate.py
- Private PDF file storage
- Local PostgreSQL Compose
- Backend dependency specification
- Offer preparation cards
- Offer analysis and matching
- Proposed interview API design
- Interview setup and presentation
- offer_import.py
- Consent and privacy notices
- FastAPI
- Deletion and checkpoint tests
- Planned voice and graph design
- Answer review and retakes
- CV scrubbing and tests
- Python Resilience Patterns
- Legacy authentication frontend
- Project agent instructions
- Find Skills
- CvImport.tsx
- CV upload integration tests
- Evaluation prompt design
- Architecture documentation templates
- Historical architecture and boundaries
- summary
- Evaluation design and goals
- Build and modify LangChain applications
- Planned voice latency observability
- LLM costs and controls
- Hardening and checkpoint roadmap
- Voice and usage implementation plans
- Prompt catalog and identity
- LLM Evaluation
- Alembic environment
- Stack and voice documentation
- Historical agent planning rules
- Draft privacy notice policy
- Historical browser verification
- Advanced Patterns
- Candidate context roadmap
- Other Tools
- Audit and token prompts
- Frontend Design
- fastapi/SKILL.md
- Dependency Injection
- Parameter Models
- Streaming
- Landing page visual and interaction guide
- Path Operations and Routing
- Pydantic
- Responses
- SpeechInputController

## God Nodes (most connected - your core abstractions)
1. `User` - 67 edges
2. `get_settings()` - 63 edges
3. `InterviewPanel()` - 38 edges
4. `TokenUsage` - 36 edges
5. `react` - 31 edges
6. `Base` - 29 edges
7. `JobWorkspace()` - 26 edges
8. `build_graph()` - 23 edges
9. `complete_json()` - 22 edges
10. `InlineMessage()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Prototype concise follow-up constraint` --semantically_similar_to--> `Short decision with background evaluation`  [INFERRED] [semantically similar]
  spike/README.md → files/VOICE_AND_LANGGRAPH.md
- `Browser-to-DeepSeek technical slice` --conceptually_related_to--> `Separate legacy backend and port`  [INFERRED]
  files/DEVELOPMENT_ROADMAP.md → spike/README.md
- `Keep Phase 0 spike isolated from product runtime` --conceptually_related_to--> `Separate legacy backend and port`  [INFERRED]
  files/PROJECT_STRUCTURE.md → spike/README.md
- `InterviewAI repository entry point` --references--> `Backend development dependency specification`  [EXTRACTED]
  README.md → backend/requirements-dev.txt
- `Historical Phase 0 and in-memory claims` --conceptually_related_to--> `Separate legacy backend and port`  [INFERRED]
  files/README (4).md → spike/README.md

## Import Cycles
- 2-file cycle: `frontend/src/features/profile/ProfileItems.tsx -> frontend/src/features/profile/ProjectList.tsx -> frontend/src/features/profile/ProfileItems.tsx`

## Hyperedges (group relationships)
- **Documented browser evidence and voice quality checks** — files_browser_matrix_historical_edge_windows_french_recognition_observation, files_evaluation_and_testing_separate_transcription_quality_from_interview_feedback, files_architecture_answer_to_speech_latency_tracking, files_product_overview_reliability_evidence_and_practice_usefulness_measures [INFERRED 0.85]
- **Documented confirmed-turn lifecycle** — files_voice_and_langgraph_recognition_lifecycle_permission_and_echo_handling, files_api_design_single_idempotent_answer_endpoint, files_voice_and_langgraph_langgraph_interrupt_and_stable_thread_resumption, files_llm_and_cost_deepseek_provider_boundary_and_task_roles [INFERRED 0.95]

## Communities (88 total, 10 thin omitted)

### Community 0 - "Interview API and lifecycle"
Cohesion: 0.06
Nodes (62): answer(), create(), detail(), end(), evaluations(), list_owned(), remove_interview(), report() (+54 more)

### Community 1 - "LangGraph planning and decisions"
Cohesion: 0.06
Nodes (46): TokenUsage, build_graph(), decide(), plan_interview(), prepare_follow_up(), prepare_turn(), plan_questions(), usage_context() (+38 more)

### Community 2 - "Legacy spike and dependencies"
Cohesion: 0.07
Nodes (30): build_graph(), decide(), prepare_follow_up(), prepare_turn(), Decision, InterviewerTurn, InterviewState, complete_json() (+22 more)

### Community 3 - "Job workspace and client"
Cohesion: 0.10
Nodes (33): JobPage(), JobWorkspace(), activate(), analyze(), compare(), fetchPreview(), remove(), save() (+25 more)

### Community 4 - "Express practice and history"
Cohesion: 0.11
Nodes (32): DurationPractice(), DURATIONS, KEY_POINTS, Point, Version, ExpressAttempt, getSnapshot(), isExpressAttempt() (+24 more)

### Community 5 - "Candidate API and persistence"
Cohesion: 0.14
Nodes (34): require_admin(), activate_job(), analyze(), analyze_job_offer(), compare_job_offer(), confirm(), create_cv(), create_job() (+26 more)

### Community 6 - "Profile editing and CV UI"
Cohesion: 0.14
Nodes (22): ProfilePage(), applyExtraction(), runAnalysis(), submitProfile(), VIEWS, CompletenessCard(), EducationItem, EducationList() (+14 more)

### Community 7 - "CI database environment"
Cohesion: 0.06
Nodes (39): defaults, env, runs-on, services, steps, run, APP_ENV, AUTH_SECRET_KEY (+31 more)

### Community 8 - "Database migration history"
Cohesion: 0.09
Nodes (12): upgrade(), upgrade(), upgrade(), upgrade(), upgrade(), upgrade(), upgrade(), upgrade() (+4 more)

### Community 9 - "Frontend dependencies and tests"
Cohesion: 0.07
Nodes (31): dependencies, next@^16.2.0, react@^19.2.0, react-dom@^19.2.0, devDependencies, jsdom@^29.1.1, @testing-library/jest-dom@^8.0.0, @testing-library/react@^16.3.3 (+23 more)

### Community 10 - "Usage dashboard and history"
Cohesion: 0.12
Nodes (33): LlmObservabilityPage(), Bars(), CHARTS, DashboardPage(), RANGES, Sparkline(), VIEWS, costFormat (+25 more)

### Community 11 - "Application views and preferences"
Cohesion: 0.15
Nodes (25): metadata, RootLayout(), SECTIONS, SettingsPage(), AppShell(), NavIcon(), NAVIGATION, NavigationLink (+17 more)

### Community 12 - "Structured runtime prompts"
Cohesion: 0.07
Nodes (31): Decide the next interview turn, JSON-only output for decide, English and French interview prompt output, Untrusted tagged prompt content, Decision input fields, Templated input for decide, Rubric-based qualitative answer evaluation, JSON-only output for evaluate (+23 more)

### Community 13 - "Account identity and tokens"
Cohesion: 0.11
Nodes (9): current_active_user(), get_access_token_db(), get_database_strategy(), get_or_create_local_user(), get_user_db(), get_user_manager(), UserManager, get_async_session() (+1 more)

### Community 14 - "Candidate schemas and adapters"
Cohesion: 0.13
Nodes (16): suggest_profile_text(), ConsentRequest, CvEducation, CvExperience, CvExtractionResponse, CvProject, EducationEntry, ExperienceEntry (+8 more)

### Community 15 - "llm-evaluation — detailed patterns and worked examples"
Cohesion: 0.10
Nodes (20): A/B Testing, Annotation Guidelines, Automated Metrics Implementation, Benchmarking, BERTScore, BLEU Score, Custom Metrics, Human Evaluation Frameworks (+12 more)

### Community 16 - "ORM model relationships"
Cohesion: 0.27
Nodes (10): Base, AccessToken, AnswerEvaluation, AnswerEvent, ConsentRecord, CvDocument, CvExtraction, InterviewQuestion (+2 more)

### Community 17 - "Simulation history and comparison"
Cohesion: 0.12
Nodes (22): HISTORY_VIEWS, HistoryPage(), HistoryView(), SimulationHistory(), loadProgress(), open(), runComparison(), STATUS_LABELS (+14 more)

### Community 18 - "get_settings"
Cohesion: 0.07
Nodes (22): get_settings(), new_request_id(), reset(), check_write_request_origin(), attach_request_id(), handle_http_error(), handle_llm_error(), handle_unexpected_error() (+14 more)

### Community 19 - "eval_variance.py"
Cohesion: 0.09
Nodes (19): configure_logging(), JsonFormatter, redact(), DimensionEvaluation, EvaluationOutput, ReportOutput, rubric_brief(), rubric_for() (+11 more)

### Community 21 - "Interview speech playback"
Cohesion: 0.12
Nodes (32): InterviewPanel(), acceptNotice(), beginListening(), confirmAnswer(), decideRetention(), finishInterview(), playTurn(), requestFinish() (+24 more)

### Community 22 - "usage.py"
Cohesion: 0.19
Nodes (12): UsageRecord, UsageContext, estimate_cost(), flush_deferred_usage(), record_usage(), _write_usage_records(), FakeUsage, test_cost_estimate_uses_the_stored_price_schedule() (+4 more)

### Community 23 - "CV profiling and normalization"
Cohesion: 0.30
Nodes (7): build_pdf(), grant_consent(), register_and_login(), test_cv_analysis_extracts_fields_and_confirms_profile(), fake_extract(), test_scanned_cv_requires_manual_entry(), upload()

### Community 24 - "PDF extraction and timeout"
Cohesion: 0.11
Nodes (12): extract_text(), PdfUnreadable, _read(), selector_loop_factory(), test_registration_login_protected_identity_and_logout_revocation(), test_interview_and_cv_are_blocked_without_processing_consent(), test_new_notice_version_requires_consent_again(), build_pdf() (+4 more)

### Community 25 - "next"
Cohesion: 0.17
Nodes (5): nextConfig, ErrorPage(), NotFound(), PageState(), next

### Community 26 - "Authentication and rate limiter"
Cohesion: 0.20
Nodes (6): login_rate_guard(), me(), register(), RegisterPayload, RegistrationMessage, UserResponse

### Community 28 - "TypeScript build configuration"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 29 - "services/candidate.py"
Cohesion: 0.18
Nodes (20): read_profile(), update_profile(), CvExtractionResult, ProfileResponse, ProfileUpdate, activate_job_description(), analyze_cv(), confirm_extraction() (+12 more)

### Community 30 - "Private PDF file storage"
Cohesion: 0.21
Nodes (10): InvalidUpload, remove_stored_file(), safe_display_name(), storage_root(), store_upload(), stored_path(), validate_metadata(), test_safe_display_name_strips_paths() (+2 more)

### Community 31 - "Local PostgreSQL Compose"
Cohesion: 0.11
Nodes (17): environment, healthcheck, image, ports, restart, volumes, POSTGRES_DB, POSTGRES_PASSWORD (+9 more)

### Community 32 - "Backend dependency specification"
Cohesion: 0.25
Nodes (8): FastAPI Users and SQLAlchemy adapter, FastAPI and Uvicorn, PyPDF candidate document parser, SQLAlchemy async, asyncpg and Psycopg, Backend development dependency specification, Backend dependency specification, OpenAI-compatible SDK and HTTPX, LangGraph with PostgreSQL checkpoint adapter

### Community 33 - "Offer preparation cards"
Cohesion: 0.33
Nodes (11): JobPreparation(), addSkill(), saveDraft(), EMPTY_PREPARATION, JobPreparationDraft, preparationSkills(), profileExamples(), readJobPreparation() (+3 more)

### Community 34 - "Offer analysis and matching"
Cohesion: 0.32
Nodes (10): CandidateProfile, JobAnalysis, OfferComparison, analyse_and_store(), analyse_offer(), compare_offer(), compare_profile(), _normalise() (+2 more)

### Community 35 - "Proposed interview API design"
Cohesion: 0.14
Nodes (15): Proposed API Design, Scoped usage and operational endpoints, Single idempotent answer endpoint, Versioned JSON and multipart HTTP API, Candidate-confirmed answer boundary, Authentication Foundation Decision, Authentication production limitations, Revocable PostgreSQL cookie token (+7 more)

### Community 36 - "Interview setup and presentation"
Cohesion: 0.19
Nodes (18): start(), PendingAnswer, InterviewSessionView(), InterviewSetup(), InterviewStatus, STATUS_LABELS, ConsentStatus, createInterview() (+10 more)

### Community 37 - "offer_import.py"
Cohesion: 0.09
Nodes (13): Settings, JobImportPreview, DeepSeekPage, fetch_offer_preview(), validate_import_host(), register_and_login(), test_job_offer_can_be_updated_activated_and_deleted(), test_offer_import_returns_a_preview_without_saving() (+5 more)

### Community 38 - "Consent and privacy notices"
Cohesion: 0.32
Nodes (9): read_consent(), save_consent(), ConsentStatus, history_retention_granted(), latest_decision(), notice_text(), notice_version(), record_decision() (+1 more)

### Community 39 - "FastAPI"
Cohesion: 0.11
Nodes (19): Async vs Sync *path operations*, Dependency Injection, Deploy to FastAPI Cloud, Do not use Ellipsis for *path operations* or Pydantic models, Do not use Pydantic RootModels, FastAPI, Including Routers, OpenTelemetry (+11 more)

### Community 40 - "Deletion and checkpoint tests"
Cohesion: 0.18
Nodes (5): count_rows(), fake_complete_json(), grant_consent(), test_account_deletion_removes_every_location(), test_interview_deletion_removes_rows_and_checkpoints()

### Community 41 - "Planned voice and graph design"
Cohesion: 0.20
Nodes (12): Cross-store retention and deletion, PostgreSQL thread checkpoint strategy, Proposed Database Design, Browser-to-DeepSeek technical slice, Evidence-gated voice upgrade roadmap, Historical Development Roadmap and Status Notes, Reported workflow and recovery milestones, Selective infrastructure and voice upgrades (+4 more)

### Community 42 - "Answer review and retakes"
Cohesion: 0.29
Nodes (8): AnswerComparison(), CRITERIA, criterionLabel(), InterviewAnswerReview(), levelLabel(), LEVELS, ReviewQuestion(), QuestionFeedback

### Community 43 - "CV scrubbing and tests"
Cohesion: 0.31
Nodes (6): scrub_identifiers(), test_scrub_keeps_date_ranges(), test_scrub_keeps_ordinary_text_unchanged(), test_scrub_removes_emails_phones_urls_and_streets(), test_scrub_removes_international_phone_formats(), test_scrub_removes_known_name_and_keeps_content()

### Community 44 - "Python Resilience Patterns"
Cohesion: 0.12
Nodes (15): 1. Transient vs Permanent Failures, 2. Exponential Backoff, 3. Jitter, 4. Bounded Retries, Best Practices Summary, Core Concepts, Detailed worked examples and patterns, Fundamental Patterns (+7 more)

### Community 45 - "Legacy authentication frontend"
Cohesion: 0.44
Nodes (9): AuthForm(), submit(), CurrentUser, getCurrentUser(), login(), logout(), readError(), register() (+1 more)

### Community 46 - "Project agent instructions"
Cohesion: 0.20
Nodes (10): Project instructions and graph maintenance, Graph-first project navigation policy, Graphify is selected for architecture analysis, Project-local installed Codex skills, Task-scoped skill discovery policy, Read-only task precedence, Installed skill execution requirements, Report applied skills and contributions (+2 more)

### Community 47 - "Find Skills"
Cohesion: 0.14
Nodes (13): Common Skill Categories, Find Skills, How to Help Users Find Skills, Step 1: Understand What They Need, Step 2: Check the Leaderboard First, Step 3: Search for Skills, Step 4: Verify Quality Before Recommending, Step 5: Present Options to the User (+5 more)

### Community 48 - "CvImport.tsx"
Cohesion: 0.26
Nodes (12): CvImport(), remove(), submit(), extractionChecks(), STATUS, WritingAssistant(), ask(), CvDocument (+4 more)

### Community 49 - "CV upload integration tests"
Cohesion: 0.38
Nodes (5): grant_consent(), register_and_login(), test_cv_upload_rejects_oversized_files(), test_cv_upload_validates_structure_and_is_private_to_its_owner(), upload()

### Community 50 - "Evaluation prompt design"
Cohesion: 0.22
Nodes (10): Bounded partial report from stored evaluations, Evaluation stability and agreement study, Phase 5 evidence-based feedback plan, Versioned qualitative rubrics, Candidate and job extraction templates, DeepSeek runtime prompt design reference, JSON mode, Pydantic validation and bounded prompts, P-DECIDE critical-path template (+2 more)

### Community 51 - "Architecture documentation templates"
Cohesion: 0.19
Nodes (13): Application-flow and integration inventory, Project architecture template, Unverified stack and repository map, Current project state template, Validation status placeholder, Architectural decision record fields, Technical decisions template, Known issues template (+5 more)

### Community 52 - "Historical architecture and boundaries"
Cohesion: 0.22
Nodes (9): DeepSeek provider boundary and task roles, Historical Phase 0 and in-memory claims, Legacy Planning Readme, Short decision with background evaluation, LangGraph checkpoint and provider dependency bounds, Phase 0 Backend Dependency Declarations, Legacy Phase 0 Spike Readme, Prototype concise follow-up constraint (+1 more)

### Community 53 - "summary"
Cohesion: 0.22
Nodes (7): bounded_range(), requests(), summary(), _bucket_key(), usage_dashboard(), usage_recent_requests(), usage_summary()

### Community 54 - "Evaluation design and goals"
Cohesion: 0.29
Nodes (8): Evaluation and Testing Design, Human-label calibration and variance experiment, Layered offline-default verification strategy, Qualitative, evidence-first answer rubric, InterviewAI Product Vision, Reliability, evidence and practice usefulness measures, Turn-based practice interaction, Voice interview practice and learning

### Community 55 - "Build and modify LangChain applications"
Cohesion: 0.22
Nodes (8): Build and modify LangChain applications, Choose the application architecture, How the components relate, Implement at the right layer, Retrieve the implementation contract, Understand the application, Use current tools, Verify the requested behavior

### Community 56 - "Planned voice latency observability"
Cohesion: 0.29
Nodes (7): Answer-to-speech latency tracking, Browser, API, graph, provider and PostgreSQL boundary, System Architecture Design, Keep Phase 0 spike isolated from product runtime, Proposed Repository Structure, Responsibility-based frontend/backend module boundaries, Thin routes and local rule ownership

### Community 57 - "LLM costs and controls"
Cohesion: 0.33
Nodes (7): Atomic metered provider budget proposal, Bounded structured output and retries, LLM Performance and Cost Design, Consent, transient history and cross-store deletion, Operational budgets, rate limits and protected metrics, Security and Privacy Requirements, Untrusted candidate input and structured validation

### Community 58 - "Hardening and checkpoint roadmap"
Cohesion: 0.17
Nodes (12): Checkpoint restart and spike measurement, Bounded plan generation and question persistence, Interrupt/resume and code-bounded decision, InterviewState and Pydantic turn contracts, Phase 4 interview workflow plan, PostgreSQL checkpoint and durable response replay, Recoverable same-event retry, Cross-store session and account deletion (+4 more)

### Community 59 - "Voice and usage implementation plans"
Cohesion: 0.18
Nodes (11): Browser voice prototype and typed fallback, Idempotent spike answer API, LangGraph interrupt and resume prototype, Phase 0 technical spike plan, Validated DeepSeek LLM provider, Interview reducer and editable transcript, Manual browser matrix, Persistent answer events and duration bounds (+3 more)

### Community 60 - "Prompt catalog and identity"
Cohesion: 0.29
Nodes (7): Authentication and ownership boundary target, Host processes and PostgreSQL Compose, Phase 1 foundation and authentication plan, SQLAlchemy and Alembic schema foundation, InterviewAI agent prompt library index, Phase prompts and prompt taxonomy, Prompt library file index

### Community 61 - "LLM Evaluation"
Cohesion: 0.22
Nodes (8): 1. Automated Metrics, 2. Human Evaluation, 3. LLM-as-Judge, Core Evaluation Types, Detailed patterns and worked examples, LLM Evaluation, Quick Start, When to Use This Skill

### Community 62 - "Alembic environment"
Cohesion: 0.53
Nodes (4): include_object(), run_migrations_offline(), run_migrations_online(), run_sync_migrations()

### Community 63 - "Stack and voice documentation"
Cohesion: 0.33
Nodes (6): Planning-era technology table with Tailwind, Browser audio and hosted LLM text disclosure, Browser speech and adapter constraints, Local services with hosted dependencies, Proposed Next.js, FastAPI, DeepSeek and LangGraph stack, Proposed Technology Stack

### Community 64 - "Historical agent planning rules"
Cohesion: 0.33
Nodes (6): Background answer evaluation and PostgreSQL, Browser–FastAPI–LangGraph–DeepSeek boundaries, Historical coding-agent design rules, Python-controlled interview policy, Redaction, typed results and untrusted data, Background answer evaluation

### Community 65 - "Draft privacy notice policy"
Cohesion: 0.40
Nodes (5): Draft browser audio handling policy, Draft DeepSeek payload and redaction policy, Draft interview and account deletion statement, Draft privacy notice, Draft PostgreSQL retention policy

### Community 66 - "Historical browser verification"
Cohesion: 0.40
Nodes (5): Historical Browser Verification Matrix, Historical Edge/Windows French recognition observation, Typed fallback when recognition is unavailable, Separate transcription quality from interview feedback, Recognition lifecycle, permission and echo handling

### Community 67 - "Advanced Patterns"
Cohesion: 0.25
Nodes (7): Advanced Patterns, Pattern 5: Logging Retry Attempts, Pattern 6: Timeout Decorator, Pattern 7: Cross-Cutting Concerns via Decorators, Pattern 8: Dependency Injection for Testability, Pattern 9: Fail-Safe Defaults, python-resilience — detailed worked examples

### Community 68 - "Candidate context roadmap"
Cohesion: 0.40
Nodes (5): CV text extraction and identifier scrubbing, Phase 3 candidate context plan, Private bounded PDF ingestion, Profile and job-description CRUD target, Versioned LLM extraction with user review

### Community 69 - "Other Tools"
Cohesion: 0.29
Nodes (7): Asyncer, HTTPX, Other Tools, Ruff, SQLModel for SQL databases, ty, uv

### Community 70 - "Audit and token prompts"
Cohesion: 0.40
Nodes (5): Planning token budget, Architecture boundary and test-gap audit, LLM token budget audit, Quality audit prompt library, Security and contract synchronization reviews

### Community 72 - "Frontend Design"
Cohesion: 0.29
Nodes (6): Design principles, Frontend Design, Ground your designs in the subject matter, More on writing in design, Process: plan, review against the brief, build, critique, Restraint and self-critique

### Community 78 - "fastapi/SKILL.md"
Cohesion: 0.33
Nodes (3): Cloud tasks, FastAPI Cloud, Get started

### Community 79 - "Dependency Injection"
Cohesion: 0.40
Nodes (4): Class Dependencies, Dependencies with `yield` and `scope`, Dependency Injection, Limit dependency concurrency

### Community 80 - "Parameter Models"
Cohesion: 0.40
Nodes (4): Extra fields and shared names, Forms and unions, Multiple and optional models, Parameter Models

### Community 81 - "Streaming"
Cohesion: 0.40
Nodes (4): Server-Sent Events (SSE), Stream bytes, Stream JSON Lines, Streaming

### Community 82 - "Landing page visual and interaction guide"
Cohesion: 0.40
Nodes (5): Frontend shipping accessibility checks, Landing page visual and interaction guide, Complete frontend interaction states, Frontend reduced-motion guidance, Named frontend typography and spacing tokens

### Community 83 - "Path Operations and Routing"
Cohesion: 0.50
Nodes (3): Including Routers, Path Operations and Routing, Use one HTTP operation per function

### Community 84 - "Pydantic"
Cohesion: 0.50
Nodes (3): Do not use Ellipsis, Do not use Pydantic RootModels, Pydantic

### Community 85 - "Responses"
Cohesion: 0.50
Nodes (3): Responses, Return Type or Response Model, When to use `response_model`

## Knowledge Gaps
- **83 isolated node(s):** `JSON-only output for decide`, `English and French interview prompt output`, `Templated input for decide`, `JSON-only output for evaluate`, `English and French interview prompt output` (+78 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 499 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get_settings()` connect `get_settings` to `Interview API and lifecycle`, `LangGraph planning and decisions`, `Candidate API and persistence`, `Consent and privacy notices`, `offer_import.py`, `Deletion and checkpoint tests`, `Account identity and tokens`, `CV upload integration tests`, `usage.py`, `CV profiling and normalization`, `Alembic environment`, `Authentication and rate limiter`, `Private PDF file storage`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **What connects `JSON-only output for decide`, `English and French interview prompt output`, `Templated input for decide` to the rest of the system?**
  _83 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Interview API and lifecycle` be split into smaller, more focused modules?**
  _Cohesion score 0.0633923472301542 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Application views and preferences` to `Offer preparation cards`, `Job workspace and client`, `Express practice and history`, `Interview setup and presentation`, `Profile editing and CV UI`, `Frontend dependencies and tests`, `Usage dashboard and history`, `Answer review and retakes`, `Legacy authentication frontend`, `CvImport.tsx`, `Simulation history and comparison`, `next`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Should `LangGraph planning and decisions` be split into smaller, more focused modules?**
  _Cohesion score 0.06398390342052314 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `Offer preparation cards`, `Job workspace and client`, `Express practice and history`, `Interview setup and presentation`, `Profile editing and CV UI`, `Frontend dependencies and tests`, `Application views and preferences`, `Legacy authentication frontend`, `Simulation history and comparison`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Should `Legacy spike and dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06547619047619048 - nodes in this community are weakly interconnected._