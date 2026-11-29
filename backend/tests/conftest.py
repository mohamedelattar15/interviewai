import asyncio
import sys

import pytest

from app.core import rate_limit
from app.core.config import get_settings

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


@pytest.fixture(autouse=True)
def force_authentication(monkeypatch):
    """Tests exercise the real login flow, even when the local env skips it."""
    monkeypatch.setattr(get_settings(), "local_no_auth", False)


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    rate_limit.reset()
    yield
    rate_limit.reset()
