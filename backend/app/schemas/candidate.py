from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import AnyHttpUrl, BaseModel, Field, TypeAdapter, field_validator

from app.workflows.state import Language

Skill = str
MAX_JOB_URL_LENGTH = 8192
MAX_JOB_DESCRIPTION_LENGTH = 20000
http_url = TypeAdapter(AnyHttpUrl)


def validate_job_url(value: str) -> str:
    url = http_url.validate_python(value.strip())
    if url.username is not None or url.password is not None:
        raise ValueError("The URL must not contain credentials.")
    normalized = str(url)
    if len(normalized) > MAX_JOB_URL_LENGTH:
        raise ValueError("The URL is too long.")
    return normalized


class ExperienceEntry(BaseModel):
    role: str = Field(min_length=1, max_length=180)
    organization: str | None = Field(default=None, max_length=180)
    period: str | None = Field(default=None, max_length=80)
    summary: str | None = Field(default=None, max_length=2000)


class EducationEntry(BaseModel):
    degree: str = Field(min_length=1, max_length=180)
    institution: str | None = Field(default=None, max_length=180)
    period: str | None = Field(default=None, max_length=80)


class ProjectEntry(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    organization: str | None = Field(default=None, max_length=180)
    period: str | None = Field(default=None, max_length=80)
    summary: str | None = Field(default=None, max_length=2000)
    kind: Literal["project", "publication"] = "project"
    reference: str | None = Field(default=None, max_length=300)


class ProfileUpdate(BaseModel):
    headline: str | None = Field(default=None, max_length=180)
    skills: list[Skill] = Field(default_factory=list, max_length=50)
    experience: list[ExperienceEntry] = Field(default_factory=list, max_length=20)
    education: list[EducationEntry] = Field(default_factory=list, max_length=10)
    projects: list[ProjectEntry] = Field(default_factory=list, max_length=20)

    @field_validator("headline")
    @classmethod
    def trim_headline(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None

    @field_validator("skills")
    @classmethod
    def trim_skills(cls, values: list[Skill]) -> list[Skill]:
        cleaned = [value.strip()[:80] for value in values if value.strip()]
        return list(dict.fromkeys(cleaned))


class ProfileResponse(ProfileUpdate):
    id: UUID
    updated_at: datetime | None = None


class JobDescriptionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    company: str | None = Field(default=None, max_length=180)
    description_text: str = Field(min_length=20, max_length=MAX_JOB_DESCRIPTION_LENGTH)
    source_url: str | None = Field(default=None, max_length=MAX_JOB_URL_LENGTH)

    @field_validator("title", "description_text")
    @classmethod
    def require_visible_text(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("This field must not be blank.")
        return trimmed

    @field_validator("company")
    @classmethod
    def trim_company(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip() or None

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: str | None) -> str | None:
        return validate_job_url(value) if value and value.strip() else None


class JobImportRequest(BaseModel):
    url: str = Field(max_length=MAX_JOB_URL_LENGTH)

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        return validate_job_url(value)


class JobImportPreview(BaseModel):
    title: str = Field(max_length=180)
    description_text: str = Field(min_length=20, max_length=MAX_JOB_DESCRIPTION_LENGTH)
    truncated: bool = False


class JobAnalysis(BaseModel):
    required_skills: list[str] = Field(default_factory=list, max_length=30)
    preferred_skills: list[str] = Field(default_factory=list, max_length=30)
    responsibilities: list[str] = Field(default_factory=list, max_length=15)
    required_experience: str = Field(default="", max_length=300)
    education: str = Field(default="", max_length=300)
    keywords: list[str] = Field(default_factory=list, max_length=30)


class JobDescriptionResponse(BaseModel):
    id: UUID
    title: str
    company: str | None
    description_text: str
    source_url: str | None = None
    is_active: bool
    is_favorite: bool = False
    analysis: JobAnalysis | None = None
    created_at: datetime


class JobDescriptionSummary(BaseModel):
    id: UUID
    title: str
    company: str | None
    description_text: str
    source_url: str | None = None
    is_active: bool
    is_favorite: bool = False
    analysis: JobAnalysis | None = None
    created_at: datetime


class SkillMatch(BaseModel):
    skill: str
    present: bool
    evidence: str = ""


class OfferComparison(BaseModel):
    matched_skills: list[SkillMatch] = []
    missing_skills: list[SkillMatch] = []
    relevant_experiences: list[str] = []
    improvement_areas: list[str] = []
    technical_topics: list[str] = []
    behavioral_topics: list[str] = []
    preparation_summary: str = ""


class CvDocumentResponse(BaseModel):
    id: UUID
    file_name: str
    mime_type: str
    size_bytes: int
    status: Literal["uploaded", "needs_manual_entry", "extracted", "extraction_failed"]
    created_at: datetime


class CvEducation(BaseModel):
    degree: str = Field(default="", max_length=180)
    field: str = Field(default="", max_length=180)
    institution: str = Field(default="", max_length=180)
    years: str = Field(default="", max_length=40)


class CvExperience(BaseModel):
    role: str = Field(default="", max_length=180)
    organization: str = Field(default="", max_length=180)
    years: str = Field(default="", max_length=40)
    highlights: list[str] = Field(default_factory=list, max_length=10)


class CvProject(BaseModel):
    name: str = Field(default="", max_length=180)
    summary: str = Field(default="", max_length=1000)
    kind: Literal["project", "publication"] = "project"
    reference: str = Field(default="", max_length=300)


class CvExtractionResult(BaseModel):
    headline: str = Field(default="", max_length=180)
    education: list[CvEducation] = Field(default_factory=list, max_length=10)
    experience: list[CvExperience] = Field(default_factory=list, max_length=20)
    skills: list[str] = Field(default_factory=list, max_length=50)
    projects: list[CvProject] = Field(default_factory=list, max_length=10)


class CvExtractionResponse(BaseModel):
    id: UUID
    cv_document_id: UUID
    schema_version: str
    review_status: Literal["unverified", "confirmed"]
    extracted: CvExtractionResult
    missing_details: list[str] = []
    created_at: datetime


class WritingRequest(BaseModel):
    field: Literal["headline", "experience", "project", "summary", "skill"]
    context: str = Field(min_length=1, max_length=4000)
    language: Language = "fr"


class WritingSuggestion(BaseModel):
    suggestion: str
    rationale: str = ""


class ConsentRequest(BaseModel):
    purpose: Literal["processing", "history_retention"]
    decision: Literal["granted", "declined"]


class ConsentStatus(BaseModel):
    notice_version: str
    notice_text: str
    processing: str | None
    history_retention: str | None
