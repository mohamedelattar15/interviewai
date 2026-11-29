import asyncio
import sys

import pytest

from app.core import rate_limit

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    rate_limit.reset()
    yield
    rate_limit.reset()
