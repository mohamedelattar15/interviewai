"""Measure evaluation stability against human labels.

Usage: python tools/eval_variance.py dataset.json --runs 3 --yes

The dataset is a JSON list of {"question", "expected_concepts", "answer", "human_level"}.
Costs provider tokens: the script prints the estimated call count and requires --yes.
"""

import argparse
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from app.schemas.evaluation import EvaluationOutput  # noqa: E402
from app.services.evaluation import rubric_brief  # noqa: E402
from app.services.llm import complete_json  # noqa: E402
from app.workflows.prompts import build_prompt  # noqa: E402
from app.workflows.rubrics import rubric_for  # noqa: E402


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("--runs", type=int, default=3)
    parser.add_argument("--interview-type", default="technical")
    parser.add_argument("--language", default="fr")
    parser.add_argument("--yes", action="store_true")
    return parser.parse_args()


async def evaluate(rubric: dict, language: str, sample: dict) -> EvaluationOutput:
    variables = {
        "language": language,
        "rubric_version": rubric["version"],
        "dimensions": rubric_brief(rubric),
        "question": sample["question"],
        "expected_concepts": ", ".join(sample.get("expected_concepts", [])) or "n/a",
        "candidate_answer": sample["answer"],
    }
    output, _ = await complete_json(
        build_prompt("evaluate_system", **variables),
        build_prompt("evaluate_user", **variables),
        EvaluationOutput,
        700,
    )
    return output


async def main() -> int:
    args = parse_args()
    samples = json.loads(args.dataset.read_text(encoding="utf-8"))
    calls = len(samples) * args.runs
    print(f"{len(samples)} answers x {args.runs} runs = {calls} provider calls.")
    if not args.yes:
        print("Re-run with --yes to spend tokens.")
        return 1
    rubric = rubric_for(args.interview_type)
    for sample in samples:
        runs = [await evaluate(rubric, args.language, sample) for _ in range(args.runs)]
        levels = [{dimension.name: dimension.level for dimension in run.dimensions} for run in runs]
        human = sample["human_level"]
        agreement = sum(1 for run in levels if run.get("relevance", human) == human) / len(levels)
        spread = len({tuple(sorted(run.items())) for run in levels}) / len(levels)
        print(f"{sample['question'][:50]!r}: human={human} agreement={agreement:.0%} spread={spread:.0%}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
