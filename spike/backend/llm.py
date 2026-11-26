import json
from typing import TypeVar

from openai import AsyncOpenAI
from pydantic import BaseModel, ValidationError

from .settings import get_settings

T = TypeVar("T", bound=BaseModel)


class LLMError(RuntimeError):
    """Raised when the provider fails or cannot return a valid structured result."""


class TokenUsage(BaseModel):
    input_tokens: int | None = None
    output_tokens: int | None = None
    retry_count: int = 0


async def complete_json(
    system_prompt: str,
    user_prompt: str,
    schema: type[T],
    max_tokens: int,
) -> tuple[T, TokenUsage]:
    settings = get_settings()
    if not settings.deepseek_api_key:
        raise LLMError("DeepSeek API key is not configured.")

    client = AsyncOpenAI(
        api_key=settings.deepseek_api_key,
        base_url=settings.deepseek_base_url,
        timeout=settings.llm_timeout_seconds,
        max_retries=0,
    )
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]
    last_error: Exception | None = None

    try:
        for attempt in range(3):
            try:
                response = await client.chat.completions.create(
                    model=settings.llm_model_fast,
                    messages=messages,
                    response_format={"type": "json_object"},
                    max_tokens=max_tokens,
                    extra_body={"thinking": {"type": "disabled"}},
                )
                content = response.choices[0].message.content
                if not content or not content.strip():
                    raise ValueError("The model returned empty JSON content.")
                payload = schema.model_validate_json(content)
                usage = TokenUsage(
                    input_tokens=response.usage.prompt_tokens if response.usage else None,
                    output_tokens=response.usage.completion_tokens if response.usage else None,
                    retry_count=attempt,
                )
                return payload, usage
            except (json.JSONDecodeError, ValidationError, ValueError) as exc:
                last_error = exc
        raise LLMError("DeepSeek returned invalid structured output.") from last_error
    except LLMError:
        raise
    except Exception as exc:
        raise LLMError("DeepSeek request failed.") from exc
    finally:
        await client.close()
