from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import current_active_user
from app.core.config import get_settings
from app.core.rate_limit import check
from app.db.session import get_async_session
from app.models import JobDescription, User
from app.schemas.candidate import (
    ConsentRequest,
    ConsentStatus,
    CvDocumentResponse,
    CvExtractionResponse,
    JobDescriptionCreate,
    JobDescriptionResponse,
    JobDescriptionSummary,
    JobImportPreview,
    JobImportRequest,
    OfferComparison,
    ProfileResponse,
    ProfileUpdate,
    WritingRequest,
    WritingSuggestion,
)
from app.services.candidate import (
    activate_job_description,
    analyze_cv,
    confirm_extraction,
    create_job_description,
    cv_response,
    delete_cv,
    delete_job_description,
    get_profile,
    job_response,
    list_cvs,
    list_job_descriptions,
    owned_cv,
    owned_job_description,
    save_profile,
    update_job_description,
    upload_cv,
)
from app.services.consent import latest_decision, notice_text, notice_version, record_decision
from app.services.deletion import delete_account
from app.services.offer_analysis import analyse_and_store, compare_offer
from app.services.offer_import import fetch_offer_preview
from app.services.usage import usage_dashboard, usage_recent_requests, usage_summary
from app.services.writing import suggest_writing
from app.workflows.state import Language

router = APIRouter(tags=["candidate context"])


@router.get("/profile", response_model=ProfileResponse)
async def read_profile(
    db: AsyncSession = Depends(get_async_session), user: User = Depends(current_active_user)
) -> ProfileResponse:
    return await get_profile(db, user)


@router.put("/profile", response_model=ProfileResponse)
async def update_profile(
    payload: ProfileUpdate,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> ProfileResponse:
    return await save_profile(db, user, payload)


@router.post("/job-descriptions", response_model=JobDescriptionResponse, status_code=201)
async def create_job(
    payload: JobDescriptionCreate,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> JobDescriptionResponse:
    return await create_job_description(db, user, payload)


@router.get("/job-descriptions", response_model=list[JobDescriptionSummary])
async def list_jobs(
    db: AsyncSession = Depends(get_async_session), user: User = Depends(current_active_user)
) -> list[JobDescriptionSummary]:
    return await list_job_descriptions(db, user)


@router.get("/job-descriptions/{job_id}", response_model=JobDescriptionResponse)
async def read_job(
    job_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> JobDescriptionResponse:
    return await owned_job_description(db, job_id, user)


@router.post("/job-descriptions/import", response_model=JobImportPreview)
async def preview_job_import(
    payload: JobImportRequest,
    user: User = Depends(current_active_user),
) -> JobImportPreview:
    check(f"job-import:{user.id}", get_settings().session_rate_limit_per_minute)
    return await fetch_offer_preview(payload.url)


@router.get("/cv", response_model=list[CvDocumentResponse])
async def read_cvs(
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> list[CvDocumentResponse]:
    return await list_cvs(db, user)


@router.post("/cv", response_model=CvDocumentResponse, status_code=201)
async def create_cv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> CvDocumentResponse:
    return await upload_cv(db, user, file)


@router.get("/cv/{cv_id}", response_model=CvDocumentResponse)
async def read_cv(
    cv_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> CvDocumentResponse:
    return cv_response(await owned_cv(db, cv_id, user))


@router.delete("/cv/{cv_id}", status_code=204)
async def remove_cv(
    cv_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> Response:
    await delete_cv(db, cv_id, user)
    return Response(status_code=204)


@router.post("/cv/{cv_id}/analyze", response_model=CvExtractionResponse)
async def analyze(
    cv_id: UUID,
    language: Language = "fr",
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> CvExtractionResponse:
    return await analyze_cv(db, cv_id, user, language)


@router.post("/cv/{cv_id}/confirm", response_model=ProfileResponse)
async def confirm(
    cv_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> ProfileResponse:
    return await confirm_extraction(db, cv_id, user)


@router.delete("/account", status_code=204)
async def remove_account(
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> Response:
    await delete_account(db, user)
    return Response(status_code=204)


@router.get("/usage")
async def my_usage(
    db: AsyncSession = Depends(get_async_session), user: User = Depends(current_active_user)
) -> dict:
    return await usage_summary(db, user.id)


@router.get("/consent", response_model=ConsentStatus)
async def read_consent(
    db: AsyncSession = Depends(get_async_session), user: User = Depends(current_active_user)
) -> ConsentStatus:
    settings = get_settings()
    if settings.local_no_auth and settings.app_env == "development":
        return ConsentStatus(
            notice_version=notice_version(),
            notice_text=notice_text(),
            processing="granted",
            history_retention="granted",
        )
    return ConsentStatus(
        notice_version=notice_version(),
        notice_text=notice_text(),
        processing=await latest_decision(db, user.id, "processing"),
        history_retention=await latest_decision(db, user.id, "history_retention"),
    )


@router.post("/consent", response_model=ConsentStatus, status_code=201)
async def save_consent(
    payload: ConsentRequest,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> ConsentStatus:
    await record_decision(db, user, payload.purpose, payload.decision)
    return await read_consent(db, user)


@router.put("/job-descriptions/{job_id}", response_model=JobDescriptionResponse)
async def update_job(
    job_id: UUID,
    payload: JobDescriptionCreate,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> JobDescriptionResponse:
    return await update_job_description(db, job_id, user, payload)


@router.post("/job-descriptions/{job_id}/activate", response_model=JobDescriptionResponse)
async def activate_job(
    job_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> JobDescriptionResponse:
    return await activate_job_description(db, job_id, user)


@router.delete("/job-descriptions/{job_id}", status_code=204)
async def remove_job(
    job_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> Response:
    await delete_job_description(db, job_id, user)
    return Response(status_code=204)


@router.get("/usage/dashboard")
async def my_usage_dashboard(
    days: int = 7,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> dict:
    days = max(0, min(days, 365))
    since = datetime.now(timezone.utc) - timedelta(days=days) if days else None
    return await usage_dashboard(db, user.id, since)


@router.get("/usage/requests")
async def my_usage_requests(
    days: int = 7,
    limit: int = 50,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> list[dict]:
    days = max(0, min(days, 365))
    since = datetime.now(timezone.utc) - timedelta(days=days) if days else None
    return await usage_recent_requests(db, user.id, since, max(1, min(limit, 200)))


@router.post("/profile/suggest", response_model=WritingSuggestion)
async def suggest_profile_text(
    payload: WritingRequest,
    user: User = Depends(current_active_user),
) -> WritingSuggestion:
    return await suggest_writing(user.id, payload)


@router.post("/job-descriptions/{job_id}/analyze", response_model=JobDescriptionResponse)
async def analyze_job_offer(
    job_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> JobDescriptionResponse:
    job = await db.scalar(
        select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user.id)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    job = await analyse_and_store(db, job)
    return job_response(job)


@router.get("/job-descriptions/{job_id}/comparison", response_model=OfferComparison)
async def compare_job_offer(
    job_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> OfferComparison:
    job = await db.scalar(
        select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user.id)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    return await compare_offer(db, job)


@router.post("/job-descriptions/{job_id}/favorite", response_model=JobDescriptionResponse)
async def toggle_job_favorite(
    job_id: UUID,
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(current_active_user),
) -> JobDescriptionResponse:
    job = await db.scalar(
        select(JobDescription).where(JobDescription.id == job_id, JobDescription.user_id == user.id)
    )
    if job is None:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    job.is_favorite = not job.is_favorite
    await db.commit()
    await db.refresh(job)
    return job_response(job)
