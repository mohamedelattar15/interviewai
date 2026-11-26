from uuid import UUID

from fastapi import HTTPException


def require_owner(owner_id: UUID, current_user_id: UUID) -> None:
    if owner_id != current_user_id:
        raise HTTPException(status_code=404, detail="RESOURCE_NOT_FOUND")
