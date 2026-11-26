"""Extract text from stored PDFs with bounded size and time.

Scanned PDFs have no text layer; they return an empty string so the caller can
mark the document as needing manual entry instead of inventing content.
"""

import asyncio
from pathlib import Path

from pypdf import PdfReader

MAX_PAGES = 10
EXTRACT_TIMEOUT_SECONDS = 20.0


class PdfUnreadable(Exception):
    pass


def _read(path: Path) -> str:
    reader = PdfReader(str(path))
    if len(reader.pages) > MAX_PAGES:
        raise PdfUnreadable(f"Le CV dépasse {MAX_PAGES} pages.")
    chunks: list[str] = []
    for page in reader.pages[:MAX_PAGES]:
        chunks.append(page.extract_text() or "")
    return "\n".join(chunks).strip()


async def extract_text(path: Path) -> str:
    try:
        return await asyncio.wait_for(asyncio.to_thread(_read, path), timeout=EXTRACT_TIMEOUT_SECONDS)
    except asyncio.TimeoutError as exc:
        raise PdfUnreadable("L'extraction du CV a dépassé le délai autorisé.") from exc
    except PdfUnreadable:
        raise
    except Exception as exc:
        raise PdfUnreadable("Le CV n'a pas pu être lu.") from exc
