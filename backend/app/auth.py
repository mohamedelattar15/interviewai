from collections.abc import AsyncGenerator
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi_users import BaseUserManager, FastAPIUsers, InvalidPasswordException, UUIDIDMixin
from fastapi_users.authentication import AuthenticationBackend, CookieTransport
from fastapi_users.authentication.strategy.db import AccessTokenDatabase, DatabaseStrategy
from fastapi_users_db_sqlalchemy import SQLAlchemyUserDatabase
from fastapi_users_db_sqlalchemy.access_token import SQLAlchemyAccessTokenDatabase
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import get_async_session
from app.models import AccessToken, User

settings = get_settings()
ACCESS_TOKEN_LIFETIME_SECONDS = 60 * 60 * 2


async def get_user_db(
    session: AsyncSession = Depends(get_async_session),
) -> AsyncGenerator[SQLAlchemyUserDatabase, None]:
    yield SQLAlchemyUserDatabase(session, User)


async def get_access_token_db(
    session: AsyncSession = Depends(get_async_session),
) -> AsyncGenerator[SQLAlchemyAccessTokenDatabase, None]:
    yield SQLAlchemyAccessTokenDatabase(session, AccessToken)


class UserManager(UUIDIDMixin, BaseUserManager[User, UUID]):
    reset_password_token_secret = settings.auth_secret_key
    verification_token_secret = settings.auth_secret_key

    async def validate_password(self, password: str, user) -> None:
        if len(password) < 12:
            raise InvalidPasswordException(reason="Password must contain at least 12 characters.")


async def get_user_manager(user_db=Depends(get_user_db)) -> AsyncGenerator[UserManager, None]:
    yield UserManager(user_db)


def get_database_strategy(
    access_token_db: AccessTokenDatabase[AccessToken] = Depends(get_access_token_db),
) -> DatabaseStrategy:
    return DatabaseStrategy(access_token_db, lifetime_seconds=ACCESS_TOKEN_LIFETIME_SECONDS)


cookie_transport = CookieTransport(
    cookie_name="interviewai_session",
    cookie_max_age=ACCESS_TOKEN_LIFETIME_SECONDS,
    cookie_secure=settings.cookie_secure,
    cookie_httponly=True,
    cookie_samesite="lax",
)

auth_backend = AuthenticationBackend(
    name="cookie",
    transport=cookie_transport,
    get_strategy=get_database_strategy,
)

fastapi_users = FastAPIUsers[User, UUID](get_user_manager, [auth_backend])
_optional_active_user = fastapi_users.current_user(active=True, optional=True)


async def get_or_create_local_user(db: AsyncSession) -> User:
    email = "local@interviewai.local"
    local_user = await db.scalar(select(User).where(User.email == email))
    if local_user is not None:
        return local_user
    local_user = User(
        email=email,
        hashed_password="local-no-auth-unused",
        is_active=True,
        is_verified=True,
        is_superuser=True,
    )
    db.add(local_user)
    try:
        await db.commit()
        await db.refresh(local_user)
    except IntegrityError:
        await db.rollback()
        local_user = await db.scalar(select(User).where(User.email == email))
    if local_user is None:
        raise HTTPException(status_code=500, detail="LOCAL_USER_UNAVAILABLE")
    return local_user


async def current_active_user(
    user: User | None = Depends(_optional_active_user),
    db: AsyncSession = Depends(get_async_session),
) -> User:
    current_settings = get_settings()
    if current_settings.local_no_auth:
        # Personal, local-only mode: no login screen. Refused outside development
        # so a misconfigured deployment cannot open every route.
        if current_settings.app_env != "development":
            raise HTTPException(status_code=403, detail="LOCAL_NO_AUTH_FORBIDDEN")
        return await get_or_create_local_user(db)
    if user is None:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user
