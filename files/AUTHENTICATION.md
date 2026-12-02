# InterviewAI: Authentication Foundation

## Decision

Phase 1 uses local email/password accounts with FastAPI Users, SQLAlchemy and PostgreSQL. This keeps authentication self-hosted and does not require a paid identity provider. Password hashing and the user-management flow are delegated to the library rather than implemented in application code.

The browser receives an `HttpOnly`, `SameSite=Lax` cookie. Access tokens are stored in PostgreSQL with a two-hour lifetime, so logout deletes the active token and revokes it server-side. Browser requests use credentials and the API allows only the configured frontend origin. Auth writes and unsafe cookie-authenticated requests must carry that exact `Origin` as a CSRF defense.

FastAPI Users is currently in maintenance mode: its maintainers state they will continue security and dependency updates but will not add features. It is selected for this foundation because the documented SQLAlchemy and database-token adapters cover the required flow; reassess the library before public launch and track its announced successor. See the [project status](https://github.com/fastapi-users/fastapi-users) and [database token strategy](https://fastapi-users.github.io/fastapi-users/latest/configuration/authentication/strategies/database/).

## Current routes

| Route | Access | Purpose |
|---|---|---|
| `POST /api/v1/auth/register` | Public | Create an account; returns the same generic message for new and existing email addresses |
| `POST /api/v1/auth/login` | Public | Verify credentials and set the session cookie |
| `POST /api/v1/auth/logout` | Authenticated | Delete the database token and expire the cookie |
| `GET /api/v1/auth/me` | Authenticated | Return the current account identity and role |
| `GET /health` | Public | Process health |
| `GET /ready` | Public | PostgreSQL readiness |

Registration requires a password of 12 to 128 characters. Email verification and password reset email delivery are not configured; account registration is for local development only until those flows are designed.

## Cookie and environment settings

- `AUTH_SECRET_KEY` is used for library-signed auxiliary tokens; provide a high-entropy value before deployment.
- `COOKIE_SECURE=false` is only for local HTTP. Use HTTPS and set it to `true` outside local development.
- Keep `SameSite=Lax`, HttpOnly and the allowed frontend origin aligned. The server never returns the stored access token in JSON.
- Public registration always creates a `candidate`; it cannot set the `admin` role.
- `require_owner` is the common ownership-check helper for future user-owned routes.

## Known limitations

- There is no email verification, password reset delivery, login rate limit or administrator management UI yet.
- Cookie sessions use a single access token and logout revokes only the current browser session. “Log out all devices” is not implemented.
- This is a development foundation, not a production-ready identity service. Add abuse controls and security review before real accounts are allowed.

## Local verification

With PostgreSQL running and the initial migration applied, run `python -m pytest` from `backend/`. The focused flow checks anonymous rejection, generic registration/login errors, cookie issuance, current-user identity and server-side logout revocation. The test deletes its synthetic account afterward. GitHub Actions repeats it against a fresh PostgreSQL service database.
