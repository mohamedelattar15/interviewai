import json
import logging
from time import perf_counter
from typing import TypeVar
from uuid import UUID

from openai import AsyncOpenAI
from pydantic import BaseModel, Field, ValidationError

from app.core.config import get_settings
from app.services.usage import UsageSink, record_usage

T = TypeVar("T", bound=BaseModel)
logger = logging.getLogger("interviewai.llm")


class LLMError(RuntimeError):
    pass


class LLMOutputError(LLMError):
    pass


class TokenUsage(BaseModel):
    input_tokens: int | None = None
    output_tokens: int | None = None
    retry_count: int = 0


class UsageContext(BaseModel):
    task: str
    prompt_version: str
    user_id: UUID | None = None
    session_id: UUID | None = None
    language: str | None = None
    usage_sink: UsageSink | None = Field(default=None, exclude=True, repr=False)


async def complete_json(
    system_prompt: str,
    user_prompt: str,
    schema: type[T],
    max_tokens: int,
    context: UsageContext | None = None,
) -> tuple[T, TokenUsage]:
    logger.info(
        "llm_start task=%s max_tokens=%s prompt_chars=%s",
        context.task if context else "-",
        max_tokens,
        len(system_prompt) + len(user_prompt),
    )
    settings = get_settings()
    if not settings.deepseek_api_key:
        logger.warning("llm_not_configured")
        raise LLMError("DeepSeek API key is not configured.")

    client = AsyncOpenAI(
        api_key=settings.deepseek_api_key,
        base_url=settings.deepseek_base_url,
        timeout=settings.llm_timeout_seconds,
        max_retries=0,
    )
    messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}]
    last_error: Exception | None = None
    started = perf_counter()
    try:
        for attempt in range(3):
            try:
                response = await client.chat.completions.create(
                    model=settings.llm_model_fast,
                    messages=messages,
                    response_format={"type": "json_object"},
                    max_tokens=max_tokens,
                    temperature=0,
                    extra_body={"thinking": {"type": "disabled"}},
                )
                content = response.choices[0].message.content
                if response.choices[0].finish_reason == "length":
                    raise ValueError(
                        "The reply was cut off by the output token limit; return a shorter json object."
                    )
                if not content or not content.strip():
                    raise ValueError("The model returned empty JSON content.")
                parsed = schema.model_validate_json(content)
                usage = TokenUsage(
                    input_tokens=response.usage.prompt_tokens if response.usage else None,
                    output_tokens=response.usage.completion_tokens if response.usage else None,
                    retry_count=attempt,
                )
                await record_usage(
                    context,
                    settings,
                    attempt,
                    usage,
                    round((perf_counter() - started) * 1000),
                    "ok",
                    None,
                )
                return parsed, usage
            except (json.JSONDecodeError, ValidationError, ValueError) as exc:
                last_error = exc
                messages = [
                    messages[0],
                    {
                        "role": "user",
                        "content": f"{user_prompt}\n\nYour previous reply was rejected: {str(exc)[:300]}\n"
                        "Reply again with one json object using exactly the documented keys "
                        "and allowed values.",
                    },
                ]
        await record_usage(
            context,
            settings,
            2,
            TokenUsage(),
            round((perf_counter() - started) * 1000),
            "failed",
            "INVALID_OUTPUT",
        )
        raise LLMOutputError("DeepSeek returned invalid structured output.") from last_error
    except LLMError:
        raise
    except Exception as exc:
        logger.warning("llm_request_failed error=%s detail=%s", type(exc).__name__, str(exc)[:300])
        await record_usage(
            context,
            settings,
            0,
            TokenUsage(),
            round((perf_counter() - started) * 1000),
            "failed",
            type(exc).__name__[:48],
        )
        raise LLMError("DeepSeek request failed.") from exc
    finally:
        await client.close()
