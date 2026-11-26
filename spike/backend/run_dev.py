"""Start the Phase 0 API with Psycopg's supported Windows event loop."""

import asyncio
import sys
from pathlib import Path

import uvicorn

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def selector_loop_factory(use_subprocess: bool = False) -> asyncio.AbstractEventLoop:
    """Uvicorn defaults to Proactor on Windows; Psycopg async needs Selector."""
    del use_subprocess
    return asyncio.SelectorEventLoop()


if __name__ == "__main__":
    uvicorn.run(
        "backend.main:app",
        host="127.0.0.1",
        port=8000,
        loop="backend.run_dev:selector_loop_factory",
    )
