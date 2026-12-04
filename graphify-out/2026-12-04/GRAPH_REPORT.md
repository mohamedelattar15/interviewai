# Graph Report - IA Interview  (2026-12-04)

## Corpus Check
- 219 files · ~85,093 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 3, (none) 1, .ini 1)

## Summary
- 1408 nodes · 3735 edges · 78 communities (70 shown, 8 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 194 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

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
- Database sessions and integration tests
- ORM model relationships
- Simulation history and comparison
- FastAPI and DeepSeek
- Answer evaluation and rubrics
- Backend configuration and origin
- Interview speech playback
- Usage aggregation and persistence
- CV profiling and normalization
- PDF extraction and timeout
- Frontend interview entry
- Authentication and rate limiter
- Browser speech recognition
- TypeScript build configuration
- Candidate profile services
- Private PDF file storage
- Local PostgreSQL Compose
- Repository guidance and dependencies
- Offer preparation cards
- Offer analysis and matching
- Proposed interview API design
- Interview setup and presentation
- Offer import and provider tests
- Consent and privacy notices
- Structured logging and redaction
- Deletion and checkpoint tests
- Planned voice and graph design
- Answer review and retakes
- CV scrubbing and tests
- LLM usage and offer analytics
- Legacy authentication frontend
- Project agent instructions
- Job input validation
- Windows development launchers
- CV upload integration tests
- Evaluation prompt design
- Architecture documentation templates
- Historical architecture and boundaries
- Evaluation variance tooling
- Evaluation design and goals
- Legacy LLM admin dashboard
- Planned voice latency observability
- LLM costs and controls
- Hardening and checkpoint roadmap
- Voice and usage implementation plans
- Prompt catalog and identity
- CV analysis route
- Alembic environment
- Stack and voice documentation
- Historical agent planning rules
- Draft privacy notice policy
- Historical browser verification
- Frontend error states
- Candidate context roadmap
- Interview workflow roadmap
- Audit and token prompts
- Phase zero voice plans

## God Nodes (most connected - your core abstractions)
1. `User` - 67 edges
2. `get_settings()` - 61 edges
3. `InterviewPanel()` - 38 edges
4. `TokenUsage` - 35 edges
5. `react` - 31 edges
6. `Base` - 29 edges
7. `JobWorkspace()` - 26 edges
8. `complete_json()` - 22 edges
9. `build_graph()` - 22 edges
10. `InlineMessage()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Prototype concise follow-up constraint` --semantically_similar_to--> `Short decision with background evaluation`  [INFERRED] [semantically similar]
  spike/README.md → files/VOICE_AND_LANGGRAPH.md
- `Browser-to-DeepSeek technical slice` --conceptually_related_to--> `Separate legacy backend and port`  [INFERRED]
  files/DEVELOPMENT_ROADMAP.md → spike/README.md
- `Keep Phase 0 spike isolated from product runtime` --conceptually_related_to--> `Separate legacy backend and port`  [INFERRED]
  files/PROJECT_STRUCTURE.md → spike/README.md
- `evaluate()` --uses--> `EvaluationOutput`  [INFERRED]
  tools/eval_variance.py → backend/app/schemas/evaluation.py
- `Historical Phase 0 and in-memory claims` --conceptually_related_to--> `Separate legacy backend and port`  [INFERRED]
  files/README (4).md → spike/README.md

## Import Cycles
- 2-file cycle: `frontend/src/features/profile/ProfileItems.tsx -> frontend/src/features/profile/ProjectList.tsx -> frontend/src/features/profile/ProfileItems.tsx`

## Hyperedges (group relationships)
- **Documented browser evidence and voice quality checks** — files_browser_matrix_historical_edge_windows_french_recognition_observation, files_evaluation_and_testing_separate_transcription_quality_from_interview_feedback, files_architecture_answer_to_speech_latency_tracking, files_product_overview_reliability_evidence_and_practice_usefulness_measures [INFERRED 0.85]
- **Documented confirmed-turn lifecycle** — files_voice_and_langgraph_recognition_lifecycle_permission_and_echo_handling, files_api_design_single_idempotent_answer_endpoint, files_voice_and_langgraph_langgraph_interrupt_and_stable_thread_resumption, files_llm_and_cost_deepseek_provider_boundary_and_task_roles [INFERRED 0.95]

## Communities (78 total, 8 thin omitted)

### Community 0 - "Interview API and lifecycle"
Cohesion: 0.08
Nodes (57): answer(), create(), detail(), end(), evaluations(), list_owned(), remove_interview(), report() (+49 more)

### Community 1 - "LangGraph planning and decisions"
Cohesion: 0.07
Nodes (46): TokenUsage, build_graph(), decide(), plan_interview(), prepare_follow_up(), prepare_turn(), plan_questions(), usage_context() (+38 more)

### Community 2 - "Legacy spike and dependencies"
Cohesion: 0.07
Nodes (30): build_graph(), decide(), prepare_follow_up(), prepare_turn(), Decision, InterviewerTurn, InterviewState, complete_json() (+22 more)

### Community 3 - "Job workspace and client"
Cohesion: 0.10
Nodes (36): JobPage(), JobWorkspace(), activate(), analyze(), compare(), fetchPreview(), remove(), save() (+28 more)

### Community 4 - "Express practice and history"
Cohesion: 0.11
Nodes (30): DurationPractice(), DURATIONS, KEY_POINTS, Point, Version, ExpressAttempt, getSnapshot(), isExpressAttempt() (+22 more)

### Community 5 - "Candidate API and persistence"
Cohesion: 0.17
Nodes (31): activate_job(), analyze_job_offer(), compare_job_offer(), confirm(), create_job(), list_jobs(), my_usage(), my_usage_dashboard() (+23 more)

### Community 6 - "Profile editing and CV UI"
Cohesion: 0.10
Nodes (31): ProfilePage(), applyExtraction(), runAnalysis(), submitProfile(), VIEWS, CvImport(), remove(), submit() (+23 more)

### Community 7 - "CI database environment"
Cohesion: 0.06
Nodes (39): defaults, env, runs-on, services, steps, run, APP_ENV, AUTH_SECRET_KEY (+31 more)

### Community 8 - "Database migration history"
Cohesion: 0.09
Nodes (12): upgrade(), upgrade(), upgrade(), upgrade(), upgrade(), upgrade(), upgrade(), upgrade() (+4 more)

### Community 9 - "Frontend dependencies and tests"
Cohesion: 0.08
Nodes (30): devDependencies, jsdom@^29.1.1, @testing-library/jest-dom@^8.0.0, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.13, @types/node@^24.10.0, @types/react@^19.2.0, @types/react-dom@^19.2.0 (+22 more)

### Community 10 - "Usage dashboard and history"
Cohesion: 0.15
Nodes (27): Bars(), CHARTS, DashboardPage(), RANGES, Sparkline(), VIEWS, costFormat, formatCost() (+19 more)

### Community 11 - "Application views and preferences"
Cohesion: 0.15
Nodes (24): metadata, RootLayout(), SECTIONS, SettingsPage(), AppShell(), NavIcon(), NAVIGATION, NavigationLink (+16 more)

### Community 12 - "Structured runtime prompts"
Cohesion: 0.07
Nodes (31): Decide the next interview turn, JSON-only output for decide, English and French interview prompt output, Untrusted tagged prompt content, Decision input fields, Templated input for decide, Rubric-based qualitative answer evaluation, JSON-only output for evaluate (+23 more)

### Community 13 - "Account identity and tokens"
Cohesion: 0.09
Nodes (8): current_active_user(), get_access_token_db(), get_database_strategy(), get_or_create_local_user(), get_user_db(), get_user_manager(), UserManager, AccessToken

### Community 14 - "Candidate schemas and adapters"
Cohesion: 0.14
Nodes (19): preview_job_import(), suggest_profile_text(), ConsentRequest, ConsentStatus, CvEducation, CvExperience, CvProject, EducationEntry (+11 more)

### Community 15 - "Database sessions and integration tests"
Cohesion: 0.12
Nodes (8): get_async_session(), get_fresh_async_session(), register_and_login(), test_job_offer_can_be_updated_activated_and_deleted(), test_offer_import_returns_a_preview_without_saving(), fake_fetch(), test_profile_and_job_descriptions_are_owned_and_bounded(), test_cross_user_access_is_refused_and_secrets_never_leak()

### Community 16 - "ORM model relationships"
Cohesion: 0.32
Nodes (9): Base, AnswerEvaluation, AnswerEvent, ConsentRecord, CvDocument, CvExtraction, InterviewQuestion, InterviewReport (+1 more)

### Community 17 - "Simulation history and comparison"
Cohesion: 0.17
Nodes (22): HISTORY_VIEWS, HistoryPage(), HistoryView(), SimulationHistory(), loadProgress(), open(), runComparison(), STATUS_LABELS (+14 more)

### Community 18 - "FastAPI and DeepSeek"
Cohesion: 0.15
Nodes (11): new_request_id(), attach_request_id(), handle_http_error(), handle_llm_error(), handle_unexpected_error(), health(), lifespan(), ready() (+3 more)

### Community 19 - "Answer evaluation and rubrics"
Cohesion: 0.16
Nodes (12): DimensionEvaluation, EvaluationOutput, ReportOutput, evaluate_answer(), rubric_brief(), validate_dimensions(), rubric_for(), test_evaluation_allows_not_demonstrated_without_evidence() (+4 more)

### Community 20 - "Backend configuration and origin"
Cohesion: 0.13
Nodes (9): require_owner(), get_settings(), reset(), check_write_request_origin(), force_authentication(), reset_rate_limiter(), test_rate_limiter_blocks_repeated_requests(), test_session_creation_is_rate_limited_per_user() (+1 more)

### Community 21 - "Interview speech playback"
Cohesion: 0.20
Nodes (23): InterviewPanel(), acceptNotice(), beginListening(), confirmAnswer(), decideRetention(), finishInterview(), playTurn(), requestFinish() (+15 more)

### Community 22 - "Usage aggregation and persistence"
Cohesion: 0.16
Nodes (11): bounded_range(), requests(), require_admin(), summary(), UsageRecord, _bucket_key(), estimate_cost(), record_usage() (+3 more)

### Community 23 - "CV profiling and normalization"
Cohesion: 0.19
Nodes (13): CvExtractionResult, _dedupe(), extract_profile(), missing_details(), normalise_extraction(), build_pdf(), grant_consent(), register_and_login() (+5 more)

### Community 24 - "PDF extraction and timeout"
Cohesion: 0.19
Nodes (10): extract_text(), PdfUnreadable, _read(), test_registration_login_protected_identity_and_logout_revocation(), test_interview_and_cv_are_blocked_without_processing_consent(), test_new_notice_version_requires_consent_again(), build_pdf(), test_corrupt_pdf_is_reported_as_unreadable() (+2 more)

### Community 25 - "Frontend interview entry"
Cohesion: 0.11
Nodes (10): nextConfig, dependencies, next@^16.2.0, react@^19.2.0, react-dom@^19.2.0, HomePage(), InterviewHome(), route (+2 more)

### Community 26 - "Authentication and rate limiter"
Cohesion: 0.15
Nodes (7): login_rate_guard(), me(), register(), RegisterPayload, RegistrationMessage, UserResponse, check()

### Community 27 - "Browser speech recognition"
Cohesion: 0.11
Nodes (11): createSpeechInput(), launch(), RecognitionConstructor, RecognitionLike, SPEECH_TAGS, SpeechAlternativeLike, SpeechErrorEvent, SpeechInputController (+3 more)

### Community 28 - "TypeScript build configuration"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 29 - "Candidate profile services"
Cohesion: 0.24
Nodes (13): create_cv(), update_profile(), CvDocumentResponse, ProfileResponse, ProfileUpdate, confirm_extraction(), cv_response(), get_profile() (+5 more)

### Community 30 - "Private PDF file storage"
Cohesion: 0.21
Nodes (9): InvalidUpload, safe_display_name(), storage_root(), store_upload(), stored_path(), validate_metadata(), test_safe_display_name_strips_paths(), test_storage_root_is_created_outside_web_roots() (+1 more)

### Community 31 - "Local PostgreSQL Compose"
Cohesion: 0.11
Nodes (17): environment, healthcheck, image, ports, restart, volumes, POSTGRES_DB, POSTGRES_PASSWORD (+9 more)

### Community 32 - "Repository guidance and dependencies"
Cohesion: 0.12
Nodes (17): FastAPI Users and SQLAlchemy adapter, FastAPI and Uvicorn, PyPDF candidate document parser, SQLAlchemy async, asyncpg and Psycopg, Backend development dependency specification, Backend dependency specification, OpenAI-compatible SDK and HTTPX, LangGraph with PostgreSQL checkpoint adapter (+9 more)

### Community 33 - "Offer preparation cards"
Cohesion: 0.28
Nodes (13): offerPracticeQuestion(), JobPreparation(), addSkill(), saveDraft(), EMPTY_PREPARATION, JobPreparationDraft, preparationSkills(), profileExamples() (+5 more)

### Community 34 - "Offer analysis and matching"
Cohesion: 0.31
Nodes (10): CandidateProfile, JobAnalysis, OfferComparison, SkillMatch, analyse_and_store(), compare_offer(), compare_profile(), _normalise() (+2 more)

### Community 35 - "Proposed interview API design"
Cohesion: 0.14
Nodes (15): Proposed API Design, Scoped usage and operational endpoints, Single idempotent answer endpoint, Versioned JSON and multipart HTTP API, Candidate-confirmed answer boundary, Authentication Foundation Decision, Authentication production limitations, Revocable PostgreSQL cookie token (+7 more)

### Community 36 - "Interview setup and presentation"
Cohesion: 0.24
Nodes (11): PendingAnswer, InterviewSessionView(), InterviewSetup(), InterviewStatus, STATUS_LABELS, ConsentStatus, getConsent(), Difficulty (+3 more)

### Community 37 - "Offer import and provider tests"
Cohesion: 0.18
Nodes (4): Settings, test_fetch_preserves_provider_billing_error(), test_fetch_preview_uses_configured_deepseek_transport(), test_unsupported_sources_do_not_reach_the_provider()

### Community 38 - "Consent and privacy notices"
Cohesion: 0.35
Nodes (8): read_consent(), save_consent(), history_retention_granted(), latest_decision(), notice_text(), notice_version(), record_decision(), require_processing_consent()

### Community 39 - "Structured logging and redaction"
Cohesion: 0.27
Nodes (6): configure_logging(), JsonFormatter, redact(), test_json_formatter_emits_structured_record(), test_redact_hides_sensitive_keys_and_secret_values(), test_redact_truncates_long_text()

### Community 40 - "Deletion and checkpoint tests"
Cohesion: 0.26
Nodes (5): count_rows(), fake_complete_json(), grant_consent(), test_account_deletion_removes_every_location(), test_interview_deletion_removes_rows_and_checkpoints()

### Community 41 - "Planned voice and graph design"
Cohesion: 0.20
Nodes (12): Cross-store retention and deletion, PostgreSQL thread checkpoint strategy, Proposed Database Design, Browser-to-DeepSeek technical slice, Evidence-gated voice upgrade roadmap, Historical Development Roadmap and Status Notes, Reported workflow and recovery milestones, Selective infrastructure and voice upgrades (+4 more)

### Community 42 - "Answer review and retakes"
Cohesion: 0.26
Nodes (9): AnswerComparison(), CRITERIA, criterionLabel(), InterviewAnswerReview(), levelLabel(), LEVELS, ReviewQuestion(), InterviewTurn (+1 more)

### Community 43 - "CV scrubbing and tests"
Cohesion: 0.31
Nodes (6): scrub_identifiers(), test_scrub_keeps_date_ranges(), test_scrub_keeps_ordinary_text_unchanged(), test_scrub_removes_emails_phones_urls_and_streets(), test_scrub_removes_international_phone_formats(), test_scrub_removes_known_name_and_keeps_content()

### Community 44 - "LLM usage and offer analytics"
Cohesion: 0.24
Nodes (7): UsageContext, analyse_offer(), FakeUsage, test_personal_dashboard_aggregates_usage(), seed(), test_usage_is_recorded_without_content_and_admin_access_is_restricted(), seed()

### Community 45 - "Legacy authentication frontend"
Cohesion: 0.44
Nodes (9): AuthForm(), submit(), CurrentUser, getCurrentUser(), login(), logout(), readError(), register() (+1 more)

### Community 46 - "Project agent instructions"
Cohesion: 0.20
Nodes (10): Project instructions and graph maintenance, Graph-first project navigation policy, Graphify is selected for architecture analysis, Project-local installed Codex skills, Task-scoped skill discovery policy, Read-only task precedence, Installed skill execution requirements, Report applied skills and contributions (+2 more)

### Community 49 - "CV upload integration tests"
Cohesion: 0.38
Nodes (5): grant_consent(), register_and_login(), test_cv_upload_rejects_oversized_files(), test_cv_upload_validates_structure_and_is_private_to_its_owner(), upload()

### Community 50 - "Evaluation prompt design"
Cohesion: 0.22
Nodes (10): Bounded partial report from stored evaluations, Evaluation stability and agreement study, Phase 5 evidence-based feedback plan, Versioned qualitative rubrics, Candidate and job extraction templates, DeepSeek runtime prompt design reference, JSON mode, Pydantic validation and bounded prompts, P-DECIDE critical-path template (+2 more)

### Community 51 - "Architecture documentation templates"
Cohesion: 0.22
Nodes (9): Application-flow and integration inventory, Project architecture template, Unverified stack and repository map, Current project state template, Validation status placeholder, Architectural decision record fields, Technical decisions template, Known issues template (+1 more)

### Community 52 - "Historical architecture and boundaries"
Cohesion: 0.22
Nodes (9): DeepSeek provider boundary and task roles, Historical Phase 0 and in-memory claims, Legacy Planning Readme, Short decision with background evaluation, LangGraph checkpoint and provider dependency bounds, Phase 0 Backend Dependency Declarations, Legacy Phase 0 Spike Readme, Prototype concise follow-up constraint (+1 more)

### Community 53 - "Evaluation variance tooling"
Cohesion: 0.39
Nodes (3): evaluate(), main(), parse_args()

### Community 54 - "Evaluation design and goals"
Cohesion: 0.29
Nodes (8): Evaluation and Testing Design, Human-label calibration and variance experiment, Layered offline-default verification strategy, Qualitative, evidence-first answer rubric, InterviewAI Product Vision, Reliability, evidence and practice usefulness measures, Turn-based practice interaction, Voice interview practice and learning

### Community 55 - "Legacy LLM admin dashboard"
Cohesion: 0.54
Nodes (6): LlmObservabilityPage(), get(), getUsageRequests(), getUsageSummary(), UsageRequest, UsageSummary

### Community 56 - "Planned voice latency observability"
Cohesion: 0.29
Nodes (7): Answer-to-speech latency tracking, Browser, API, graph, provider and PostgreSQL boundary, System Architecture Design, Keep Phase 0 spike isolated from product runtime, Proposed Repository Structure, Responsibility-based frontend/backend module boundaries, Thin routes and local rule ownership

### Community 57 - "LLM costs and controls"
Cohesion: 0.33
Nodes (7): Atomic metered provider budget proposal, Bounded structured output and retries, LLM Performance and Cost Design, Consent, transient history and cross-store deletion, Operational budgets, rate limits and protected metrics, Security and Privacy Requirements, Untrusted candidate input and structured validation

### Community 58 - "Hardening and checkpoint roadmap"
Cohesion: 0.29
Nodes (7): Checkpoint restart and spike measurement, PostgreSQL checkpoint and durable response replay, Cross-store session and account deletion, Logging hygiene and test gate, Operator spend reservation and rate limits, Phase 6 hardening and observability plan, Separate processing and history consent

### Community 59 - "Voice and usage implementation plans"
Cohesion: 0.29
Nodes (7): Idempotent spike answer API, Interview reducer and editable transcript, Manual browser matrix, Persistent answer events and duration bounds, Phase 2 browser voice interface plan, SpeechInput and SpeechOutput contracts, Per-attempt usage accounting and p95 dashboard

### Community 60 - "Prompt catalog and identity"
Cohesion: 0.29
Nodes (7): Authentication and ownership boundary target, Host processes and PostgreSQL Compose, Phase 1 foundation and authentication plan, SQLAlchemy and Alembic schema foundation, InterviewAI agent prompt library index, Phase prompts and prompt taxonomy, Prompt library file index

### Community 61 - "CV analysis route"
Cohesion: 0.47
Nodes (4): analyze(), CvExtractionResponse, analyze_cv(), extraction_response()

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

### Community 67 - "Frontend error states"
Cohesion: 0.60
Nodes (3): ErrorPage(), NotFound(), PageState()

### Community 68 - "Candidate context roadmap"
Cohesion: 0.40
Nodes (5): CV text extraction and identifier scrubbing, Phase 3 candidate context plan, Private bounded PDF ingestion, Profile and job-description CRUD target, Versioned LLM extraction with user review

### Community 69 - "Interview workflow roadmap"
Cohesion: 0.40
Nodes (5): Bounded plan generation and question persistence, Interrupt/resume and code-bounded decision, InterviewState and Pydantic turn contracts, Phase 4 interview workflow plan, Recoverable same-event retry

### Community 70 - "Audit and token prompts"
Cohesion: 0.40
Nodes (5): Planning token budget, Architecture boundary and test-gap audit, LLM token budget audit, Quality audit prompt library, Security and contract synchronization reviews

### Community 72 - "Phase zero voice plans"
Cohesion: 0.50
Nodes (4): Browser voice prototype and typed fallback, LangGraph interrupt and resume prototype, Phase 0 technical spike plan, Validated DeepSeek LLM provider

## Knowledge Gaps
- **83 isolated node(s):** `Project memory template and documentation index`, `JSON-only output for decide`, `Templated input for decide`, `English and French interview prompt output`, `JSON-only output for evaluate` (+78 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 385 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get_settings()` connect `Backend configuration and origin` to `Interview API and lifecycle`, `LangGraph planning and decisions`, `Legacy spike and dependencies`, `Candidate API and persistence`, `Account identity and tokens`, `Candidate schemas and adapters`, `Database sessions and integration tests`, `FastAPI and DeepSeek`, `Answer evaluation and rubrics`, `Usage aggregation and persistence`, `CV profiling and normalization`, `Authentication and rate limiter`, `Private PDF file storage`, `Offer import and provider tests`, `Consent and privacy notices`, `Deletion and checkpoint tests`, `LLM usage and offer analytics`, `CV upload integration tests`, `Alembic environment`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **What connects `Project memory template and documentation index`, `JSON-only output for decide`, `Templated input for decide` to the rest of the system?**
  _83 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Interview API and lifecycle` be split into smaller, more focused modules?**
  _Cohesion score 0.07690387016229713 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Job workspace and client` to `Offer preparation cards`, `Express practice and history`, `Interview setup and presentation`, `Profile editing and CV UI`, `Frontend dependencies and tests`, `Usage dashboard and history`, `Application views and preferences`, `Answer review and retakes`, `Legacy authentication frontend`, `Simulation history and comparison`, `Legacy LLM admin dashboard`, `Frontend interview entry`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `LangGraph planning and decisions` be split into smaller, more focused modules?**
  _Cohesion score 0.06804214223002635 - nodes in this community are weakly interconnected._
- **Why does `TokenUsage` connect `LangGraph planning and decisions` to `Deletion and checkpoint tests`, `LLM usage and offer analytics`, `Database sessions and integration tests`, `FastAPI and DeepSeek`, `Usage aggregation and persistence`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `Legacy spike and dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06538461538461539 - nodes in this community are weakly interconnected._
## Audit notes

The three semantic extraction workers did not expose token totals. Zero here is a placeholder. The architecture assessment and coverage caveats are in [ARCHITECTURE_REPORT.md](ARCHITECTURE_REPORT.md).
