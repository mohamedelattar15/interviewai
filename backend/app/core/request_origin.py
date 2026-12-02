from uuid import uuid4

from fastapi import Request
from fastapi.responses import JSONResponse

from app.core.config import get_settings


async def check_write_request_origin(request: Request, call_next):
    settings = get_settings()
    unsafe_methods = {"POST", "PUT", "PATCH", "DELETE"}
    is_auth_write = request.url.path.startswith("/api/v1/auth/")
    has_session_cookie = bool(request.cookies.get("interviewai_session"))
    is_personal_api = settings.local_no_auth and request.url.path.startswith("/api/v1/")

    if request.method in unsafe_methods and (is_auth_write or has_session_cookie or is_personal_api):
        if request.headers.get("origin") != settings.frontend_url:
            return JSONResponse(
                status_code=403,
                content={
                    "error": {
                        "code": "INVALID_REQUEST_ORIGIN",
                        "message": "The request origin is not allowed.",
                        "request_id": str(uuid4()),
                    }
                },
            )
    return await call_next(request)
