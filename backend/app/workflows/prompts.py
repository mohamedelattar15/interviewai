"""Prompt builders. Every untrusted value is wrapped in <data> tags by the caller."""

import re
from pathlib import Path

PROMPT_DIR = Path(__file__).resolve().parent / "prompts"
PLACEHOLDER = re.compile(r"\{([a-z_]+)\}")


class MissingPromptVariable(KeyError):
    pass


def load_prompt(name: str) -> str:
    return (PROMPT_DIR / f"{name}.txt").read_text(encoding="utf-8")


def build_prompt(name: str, **variables: str | int) -> str:
    template = load_prompt(name)
    missing = set(PLACEHOLDER.findall(template)) - set(variables)
    if missing:
        raise MissingPromptVariable(sorted(missing)[0])
    return PLACEHOLDER.sub(lambda match: str(variables[match.group(1)]), template)
