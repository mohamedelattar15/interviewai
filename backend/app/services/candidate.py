import logging
from uuid import UUID

from fastapi import HTTPException, UploadFile
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import CandidateProfile, CvDocument, CvExtraction, JobDescription, User
from app.schemas.candidate import (
    CvDocumentResponse,
    CvExtractionResponse,
    CvExtractionResult,
    EducationEntry,
    ExperienceEntry,
    JobAnalysis,
    JobDescriptionCreate,
    JobDescriptionResponse,
    JobDescriptionSummary,
    ProfileResponse,
    ProfileUpdate,
    ProjectEntry,
)
from app.services.consent import require_processing_consent
from app.services.cv_extract import PdfUnreadable, extract_text
from app.services.cv_profile import (
    SCHEMA_VERSION,
    extract_profile,
    missing_details,
    normalise_extraction,
)
from app.services.cv_scrub import scrub_identifiers
from app.services.cv_storage import (
    InvalidUpload,
    remove_stored_file,
    safe_display_name,
    store_upload,
    stored_path,
)
from app.services.llm import LLMError

logger = logging.getLogger("interviewai.candidate")


def profile_response(profile: CandidateProfile) -> ProfileResponse:
    return ProfileResponse(
        id=profile.id,
        headline=profile.headline,
        skills=profile.skills_json,
        experience=profile.experience_json,
        education=profile.education_json,
        projects=profile.projects_json,
        updated_at=profile.updated_at,
    )


async def get_profile(db: AsyncSession, user: User) -> ProfileResponse:
    profile = await db.scalar(select(CandidateProfile).where(CandidateProfile.user_id == user.id))
    if profile is None:
        return ProfileResponse(id=user.id, headline=None, skills=[], experience=[])
    return profile_response(profile)


async def save_profile(db: AsyncSession, user: User, payload: ProfileUpdate) -> ProfileResponse:
    profile = await db.scalar(select(CandidateProfile).where(CandidateProfile.user_id == user.id))
    values = {
        "headline": payload.headline,
        "skills_json": payload.skills,
        "experience_json": [entry.model_dump() for entry in payload.experience],
        "education_json": [entry.model_dump() for entry in payload.education],
        "projects_json": [entry.model_dump() for entry in payload.projects],
    }
    if profile is None:
        profile = CandidateProfile(user_id=user.id, **values)
        db.add(profile)
    else:
        for key, value in values.items():
            setattr(profile, key, value)
    await db.commit()
    await db.refresh(profile)
    return profile_response(profile)


def job_response(job: JobDescription) -> JobDescriptionResponse:
    return JobDescriptionResponse(
        id=job.id,
        title=job.title,
        company=job.company,
        description_text=job.description_text,
        source_url=job.source_url,
        is_active=job.is_active,
        is_favorite=job.is_favorite,
        analysis=JobAnalysis.model_validate(job.analysis_json) if job.analysis_json else None,
        created_at=job.created_at,
    )


async def create_job_description(
    db: AsyncSession, user: User, payload: JobDescriptionCreate
) -> JobDescriptionResponse:
    has_active = await db.scalar(
        select(JobDescription.id).where(JobDescription.user_id == user.id, JobDescription.is_active)
    )
    job = JobDescription(user_id=user.id, is_active=has_active is None, **payload.model_dump())
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job_response(job)


async def list_job_descriptions(db: AsyncSession, user: User) -> list[JobDescriptionSummary]:
    rows = await db.scalars(
        select(JobDescription)
        .where(JobDescription.user_id == user.id)
        .order_by(JobDescription.created_at.desc())
    )
    return [
        JobDescriptionSummary(
            id=job.id,
            title=job.title,
            company=job.company,
            description_text=job.description_text,
            source_url=job.source_url,
            is_active=job.is_active,
            is_favorite=job.is_favorite,
            analysis=JobAnalysis.model_validate(job.analysis_json) if job.analysis_json else None,
            created_at=job.created_at,
        )
        for job in rows
    ]


async def owned_job_description(db: AsyncSession, job_id: UUID, user: User) -> JobDescriptionResponse:
    job = await db.scalar(
        select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user.id)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    return job_response(job)


def cv_response(document: CvDocument) -> CvDocumentResponse:
    return CvDocumentResponse(
        id=document.id,
        file_name=document.file_name,
        mime_type=document.mime_type,
        size_bytes=document.size_bytes,
        status=document.status,
        created_at=document.created_at,
    )


async def list_cvs(db: AsyncSession, user: User) -> list[CvDocumentResponse]:
    rows = await db.scalars(
        select(CvDocument).where(CvDocument.user_id == user.id).order_by(CvDocument.created_at.desc())
    )
    return [cv_response(doc) for doc in rows]


def extraction_response(extraction: CvExtraction) -> CvExtractionResponse:
    return CvExtractionResponse(
        id=extraction.id,
        cv_document_id=extraction.cv_document_id,
        schema_version=extraction.schema_version,
        review_status=extraction.review_status,
        extracted=CvExtractionResult.model_validate(extraction.extracted_profile_json),
        missing_details=missing_details(CvExtractionResult.model_validate(extraction.extracted_profile_json)),
        created_at=extraction.created_at,
    )


async def upload_cv(db: AsyncSession, user: User, upload: UploadFile) -> CvDocumentResponse:
    await require_processing_consent(db, user)
    try:
        storage_key, size, checksum = await store_upload(upload)
    except InvalidUpload as exc:
        raise HTTPException(status_code=422, detail="INVALID_CV_FILE") from exc
    document = CvDocument(
        user_id=user.id,
        storage_key=storage_key,
        file_name=safe_display_name(upload.filename),
        mime_type="application/pdf",
        size_bytes=size,
        checksum=checksum,
    )
    db.add(document)
    try:
        await db.commit()
    except Exception:
        remove_stored_file(storage_key)
        raise
    await db.refresh(document)
    return cv_response(document)


async def owned_cv(db: AsyncSession, cv_id: UUID, user: User) -> CvDocument:
    document = await db.scalar(
        select(CvDocument).where(CvDocument.id == cv_id, CvDocument.user_id == user.id)
    )
    if document is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    return document


async def delete_cv(db: AsyncSession, cv_id: UUID, user: User) -> None:
    document = await owned_cv(db, cv_id, user)
    storage_key = document.storage_key
    await db.delete(document)
    await db.commit()
    remove_stored_file(storage_key)


async def analyze_cv(db: AsyncSession, cv_id: UUID, user: User, language: str) -> CvExtractionResponse:
    document = await owned_cv(db, cv_id, user)
    existing = await db.scalar(select(CvExtraction).where(CvExtraction.cv_document_id == document.id))
    if existing:
        return extraction_response(existing)
    try:
        text = await extract_text(stored_path(document.storage_key))
    except PdfUnreadable as exc:
        document.status = "needs_manual_entry"
        await db.commit()
        raise HTTPException(status_code=422, detail="CV_TEXT_UNAVAILABLE") from exc
    if not text:
        document.status = "needs_manual_entry"
        await db.commit()
        raise HTTPException(status_code=422, detail="CV_TEXT_UNAVAILABLE")
    name = user.email.split("@")[0] if user.email else None
    try:
        extracted = normalise_extraction(
            await extract_profile(language, scrub_identifiers(text, name), user.id)
        )
    except LLMError:
        document.status = "extraction_failed"
        await db.commit()
        raise
    extraction = CvExtraction(
        cv_document_id=document.id,
        schema_version=SCHEMA_VERSION,
        extracted_profile_json=extracted.model_dump(),
    )
    db.add(extraction)
    document.status = "extracted"
    await db.commit()
    await db.refresh(extraction)
    return extraction_response(extraction)


async def confirm_extraction(db: AsyncSession, cv_id: UUID, user: User) -> ProfileResponse:
    document = await owned_cv(db, cv_id, user)
    extraction = await db.scalar(select(CvExtraction).where(CvExtraction.cv_document_id == document.id))
    if extraction is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    extracted = CvExtractionResult.model_validate(extraction.extracted_profile_json)
    experiences = [
        ExperienceEntry(
            role=entry.role or "Exp?rience",
            organization=entry.organization or None,
            period=entry.years or None,
            summary="; ".join(entry.highlights)[:2000] or None,
        )
        for entry in extracted.experience
    ]
    projects = [
        ProjectEntry(
            name=project.name or "Projet",
            summary=project.summary[:2000] if project.summary else None,
            kind=project.kind,
            reference=project.reference or None,
        )
        for project in extracted.projects
        if project.name or project.summary
    ]
    profile = await save_profile(
        db,
        user,
        ProfileUpdate(
            headline=extracted.headline or None,
            skills=extracted.skills,
            experience=experiences[:20],
            projects=projects[:20],
            education=[
                EducationEntry(
                    degree=entry.degree or entry.field or "Formation",
                    institution=entry.institution or None,
                    period=entry.years or None,
                )
                for entry in extracted.education
            ],
        ),
    )
    extraction.review_status = "confirmed"
    await db.commit()
    logger.info(
        "cv_profile_confirmed user_id=%s experiences=%s educations=%s",
        user.id,
        len(extracted.experience),
        len(extracted.education),
    )
    return profile


async def update_job_description(
    db: AsyncSession, job_id: UUID, user: User, payload: JobDescriptionCreate
) -> JobDescriptionResponse:
    job = await db.scalar(
        select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user.id)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    job.title = payload.title
    job.company = payload.company
    job.description_text = payload.description_text
    if "source_url" in payload.model_fields_set:
        job.source_url = payload.source_url
    await db.commit()
    await db.refresh(job)
    return job_response(job)


async def activate_job_description(db: AsyncSession, job_id: UUID, user: User) -> JobDescriptionResponse:
    job = await db.scalar(
        select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user.id)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    await db.execute(update(JobDescription).where(JobDescription.user_id == user.id).values(is_active=False))
    job.is_active = True
    await db.commit()
    await db.refresh(job)
    return job_response(job)


async def delete_job_description(db: AsyncSession, job_id: UUID, user: User) -> None:
    job = await db.scalar(
        select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user.id)
    )
    if job is None:
        return
    was_active = job.is_active
    await db.delete(job)
    await db.commit()
    if was_active:
        newest = await db.scalar(
            select(JobDescription)
            .where(JobDescription.user_id == user.id)
            .order_by(JobDescription.created_at.desc())
            .limit(1)
        )
        if newest is not None:
            newest.is_active = True
            await db.commit()
