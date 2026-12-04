import logging
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from sqlalchemy import text

from app.api.admin import router as admin_router
from app.api.auth import router as auth_router
from app.api.candidate import router as candidate_router
from app.api.interviews import router as interviews_router
from app.core.config import get_settings
from app.core.logging import configure_logging, new_request_id, request_id
from app.core.request_origin import check_write_request_origin
from app.db.session import engine
from app.services.llm import LLMError, LLMOutputError
from app.workflows.interview_graph import build_graph

settings = get_settings()
configure_logging()


@asynccontextmanager
async def lifespan(application: FastAPI):
    checkpoint_url = settings.database_url.replace("+asyncpg", "")
    async with AsyncPostgresSaver.from_conn_string(checkpoint_url) as checkpointer:
        await checkpointer.setup()
        application.state.graph = build_graph(checkpointer)
        yield
    await engine.dispose()


app = FastAPI(title="InterviewAI API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def attach_request_id(request: Request, call_next):
    token = request_id.set(new_request_id())
    try:
        response = await call_next(request)
    finally:
        request_id.reset(token)
    response.headers["X-Request-ID"] = request_id.get()
    return response


app.middleware("http")(check_write_request_origin)


app.include_router(auth_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(candidate_router, prefix="/api/v1")
app.include_router(interviews_router, prefix="/api/v1")


@app.exception_handler(Exception)
async def handle_unexpected_error(_: Request, exc: Exception) -> JSONResponse:
    logging.getLogger("interviewai.errors").exception("unhandled_error type=%s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_ERROR",
                "message": "Une erreur interne est survenue. Réessayez.",
                "request_id": request_id.get(),
            }
        },
    )


@app.exception_handler(HTTPException)
async def handle_http_error(_: Request, exc: HTTPException) -> JSONResponse:
    code = str(exc.detail)
    message = {
        "LOGIN_BAD_CREDENTIALS": "Email ou mot de passe incorrect.",
        "SESSION_NOT_FOUND": "La session demandée est introuvable.",
        "SESSION_NOT_ACTIVE": "Cette session n'est plus active.",
        "SESSION_EXPIRED": "La durée maximale de cette session est dépassée.",
        "QUESTION_NOT_CURRENT": "Cette question n'est plus la question en cours.",
        "LLM_UNAVAILABLE": "L'intervieweur est momentanément indisponible. Réessayez.",
        "LLM_BAD_OUTPUT": "L'intervieweur n'a pas produit une réponse valide. Réessayez.",
        "INVALID_CV_FILE": "Le fichier CV est refusé : PDF de moins de 5 Mo attendu.",
        "CV_TEXT_UNAVAILABLE": (
            "Ce CV ne contient pas de texte exploitable (document scanné ou image). L'OCR n'est pas pris "
            "en charge : saisissez votre parcours manuellement dans le profil, il sera utilisé pour "
            "personnaliser l'entretien."
        ),
        "RATE_LIMITED": "Trop de tentatives. Patientez une minute avant de réessayer.",
        "DAILY_SESSION_LIMIT": "Limite quotidienne d'entretiens atteinte. Réessayez demain.",
        "SESSION_ANSWER_LIMIT": "Cette session a atteint son nombre maximal de réponses.",
        "CONSENT_REQUIRED": "Acceptez l'avis de confidentialité avant de commencer.",
        "ADMIN_ONLY": "Accès réservé aux administrateurs.",
        "INTERVIEW_START_TIMEOUT": "La préparation de l'entretien a dépassé le délai. Réessayez.",
        "REPORT_NOT_READY": "Le rapport n'est pas encore disponible. Terminez l'entretien puis réessayez.",
        "RESOURCE_NOT_FOUND": "La ressource demandée est introuvable.",
        "JOB_IMPORT_LINKEDIN": "Conservez le lien LinkedIn et collez le texte utile de l’annonce.",
        "JOB_IMPORT_PUBLIC_URL_REQUIRED": "La récupération nécessite un lien vers une page publique.",
        "JOB_IMPORT_NOT_CONFIGURED": "La récupération DeepSeek nécessite une clé API configurée.",
        "JOB_IMPORT_TIMEOUT": "DeepSeek n’a pas répondu à temps. Vous pouvez coller le texte de l’annonce.",
        "JOB_IMPORT_UNAVAILABLE": "Page inaccessible via DeepSeek. Vous pouvez coller le texte de l’annonce.",
        "JOB_IMPORT_EMPTY": "La page renvoyée contient trop peu de texte. Collez la description de l’offre.",
        "JOB_IMPORT_PAYMENT_REQUIRED": "Solde DeepSeek insuffisant. Vous pouvez coller le texte.",
    }.get(code, code.replace("_", " ").capitalize())
    return JSONResponse(
        status_code=exc.status_code,
        headers=exc.headers,
        content={"error": {"code": code, "message": message, "request_id": str(uuid4())}},
    )


@app.exception_handler(LLMError)
async def handle_llm_error(_: Request, exc: LLMError) -> JSONResponse:
    is_output = isinstance(exc, LLMOutputError)
    return JSONResponse(
        status_code=503,
        content={
            "error": {
                "code": "LLM_BAD_OUTPUT" if is_output else "LLM_UNAVAILABLE",
                "message": "L'intervieweur n'a pas produit une réponse valide. Réessayez."
                if is_output
                else "L'intervieweur est momentanément indisponible. Réessayez.",
                "request_id": str(uuid4()),
            }
        },
    )


@app.get("/health", tags=["operations"])
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ready", tags=["operations"])
async def ready() -> JSONResponse:
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except Exception:
        return JSONResponse(
            status_code=503,
            content={
                "error": {
                    "code": "DATABASE_NOT_READY",
                    "message": "The database is not available.",
                    "request_id": str(uuid4()),
                }
            },
        )
    return JSONResponse(status_code=200, content={"status": "ready"})
