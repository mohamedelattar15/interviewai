"""Writing suggestions for profile fields.

The model rewrites or expands what the candidate already wrote; it must not add
qualifications, dates, employers or skills that are not in the input.
"""

from app.schemas.candidate import WritingRequest, WritingSuggestion
from app.services.llm import UsageContext, complete_json
from app.workflows.prompts import build_prompt

PROMPT_VERSION = "writing-v1"

FIELD_HINTS = {
    "headline": "a short professional headline (max 120 characters)",
    "experience": "a concise experience summary (max 400 characters)",
    "project": "a concise project or publication description (max 400 characters)",
    "summary": "a short professional summary (max 600 characters)",
    "skill": "a short description of one skill in context (max 200 characters)",
}


async def suggest_writing(user_id, payload: WritingRequest) -> WritingSuggestion:
    variables = {
        "language": payload.language,
        "field": payload.field,
        "field_hint": FIELD_HINTS[payload.field],
        "context": payload.context,
    }
    suggestion, _ = await complete_json(
        build_prompt("writing_system", **variables),
        build_prompt("writing_user", **variables),
        WritingSuggestion,
        350,
        UsageContext(task="writing", prompt_version=PROMPT_VERSION, user_id=user_id),
    )
    return suggestion
