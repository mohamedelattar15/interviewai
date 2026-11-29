from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from fastapi_users import schemas
from fastapi_users.exceptions import UserAlreadyExists
from pydantic import BaseModel, Field

from app.auth import auth_backend, current_active_user, fastapi_users
from app.core.config import get_settings
from app.core.rate_limit import check
from app.models import User

router = APIRouter(prefix="/auth", tags=["authentication"])


async def login_rate_guard(request: Request) -> None:
    client_host = request.client.host if request.client else "unknown"
    check(f"login:{client_host}", get_settings().auth_rate_limit_per_minute)


router.include_router(fastapi_users.get_auth_router(auth_backend), dependencies=[Depends(login_rate_guard)])


class RegisterPayload(schemas.BaseUserCreate):
    password: str = Field(min_length=12, max_length=128)


class RegistrationMessage(BaseModel):
    message: str


class UserResponse(BaseModel):
    id: UUID
    email: str
    role: str


@router.post("/register", response_model=RegistrationMessage, status_code=202)
async def register(
    payload: RegisterPayload,
    request: Request,
    response: Response,
    user_manager=Depends(fastapi_users.get_user_manager),
) -> RegistrationMessage:
    client_host = request.client.host if request.client else "unknown"
    check(f"register:{client_host}", get_settings().auth_rate_limit_per_minute)
    try:
        await user_manager.create(payload, safe=True, request=request)
    except UserAlreadyExists:
        pass
    response.status_code = 202
    return RegistrationMessage(message="If the account can be created, you can sign in.")


@router.get("/me", response_model=UserResponse)
async def me(user: User = Depends(current_active_user)) -> UserResponse:
    return UserResponse(id=user.id, email=user.email, role=user.role)
