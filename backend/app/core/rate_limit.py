"""Small in-process sliding-window limiter.

Suitable for a single process. With several workers or hosts, move the counter
to PostgreSQL or Redis before relying on it for cost protection.
"""

from collections import defaultdict, deque
from time import monotonic

from fastapi import HTTPException

WINDOW_SECONDS = 60.0
_hits: dict[str, deque[float]] = defaultdict(deque)


def check(key: str, limit: int, window: float = WINDOW_SECONDS) -> None:
    now = monotonic()
    hits = _hits[key]
    while hits and now - hits[0] > window:
        hits.popleft()
    if len(hits) >= limit:
        raise HTTPException(status_code=429, detail="RATE_LIMITED")
    hits.append(now)


def reset() -> None:
    _hits.clear()
