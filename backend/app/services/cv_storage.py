"""Private CV storage with structural PDF validation.

Only the first bytes are inspected: a PDF must start with the ``%PDF-`` signature.
Client file names are never used as paths; storage keys are generated UUIDs.
"""

import hashlib
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile

from app.core.config import get_settings

PDF_SIGNATURE = b"%PDF-"
CHUNK_BYTES = 64 * 1024


class InvalidUpload(Exception):
    pass


def storage_root() -> Path:
    root = get_settings().cv_storage_dir
    root.mkdir(parents=True, exist_ok=True)
    return root


def safe_display_name(name: str | None) -> str:
    base = Path(name or "cv.pdf").name.replace("\\", "_").strip()
    return (base or "cv.pdf")[:255]


def validate_metadata(file_name: str, content_type: str | None) -> None:
    if not file_name.lower().endswith(".pdf"):
        raise InvalidUpload("Seuls les fichiers PDF sont acceptés.")
    if content_type not in {"application/pdf", "application/octet-stream"}:
        raise InvalidUpload("Le type du fichier n'est pas un PDF.")


async def store_upload(upload: UploadFile) -> tuple[str, int, str]:
    """Stream the upload to private storage, enforcing the size cap while reading."""
    validate_metadata(safe_display_name(upload.filename), upload.content_type)
    limit = get_settings().cv_max_bytes
    key = f"{uuid4().hex}.pdf"
    target = storage_root() / key
    digest = hashlib.sha256()
    total = 0
    try:
        with target.open("wb") as handle:
            while chunk := await upload.read(CHUNK_BYTES):
                total += len(chunk)
                if total > limit:
                    raise InvalidUpload("Le fichier dépasse la taille maximale autorisée.")
                digest.update(chunk)
                handle.write(chunk)
        with target.open("rb") as handle:
            if handle.read(len(PDF_SIGNATURE)) != PDF_SIGNATURE:
                raise InvalidUpload("Le fichier n'est pas un PDF valide.")
    except InvalidUpload:
        target.unlink(missing_ok=True)
        raise
    return key, total, digest.hexdigest()


def stored_path(storage_key: str) -> Path:
    if not storage_key.endswith(".pdf") or "/" in storage_key or "\\" in storage_key:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
    return storage_root() / storage_key


def remove_stored_file(storage_key: str) -> None:
    try:
        stored_path(storage_key).unlink(missing_ok=True)
    except HTTPException:
        return
