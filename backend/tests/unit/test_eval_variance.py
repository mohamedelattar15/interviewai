import asyncio
import importlib.util
import json
from pathlib import Path

from app.services.llm import TokenUsage

SCRIPT = Path(__file__).resolve().parents[3] / "tools" / "eval_variance.py"


def load_script():
    spec = importlib.util.spec_from_file_location("eval_variance", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_fake_provider_runs_three_answers(tmp_path, monkeypatch, capsys) -> None:
    module = load_script()

    async def fake(system_prompt, user_prompt, schema, max_tokens):
        return (
            schema(
                status="ok",
                dimensions=[{"name": "relevance", "level": "solid", "evidence": ["ok"]}],
            ),
            TokenUsage(),
        )

    monkeypatch.setattr(module, "complete_json", fake)
    dataset = tmp_path / "sample.json"
    dataset.write_text(
        json.dumps(
            [
                {"question": f"Question {index}?", "answer": "R?ponse.", "human_level": "solid"}
                for index in range(3)
            ]
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr("sys.argv", ["eval_variance.py", str(dataset), "--runs", "2", "--yes"])
    assert asyncio.run(module.main()) == 0
    output = capsys.readouterr().out
    assert "6 provider calls" in output
    assert output.count("agreement=100%") == 3


def test_requires_yes_flag(tmp_path, monkeypatch, capsys) -> None:
    module = load_script()
    dataset = tmp_path / "sample.json"
    dataset.write_text(json.dumps([{"question": "Q?", "answer": "A.", "human_level": "solid"}]))
    monkeypatch.setattr("sys.argv", ["eval_variance.py", str(dataset)])
    assert asyncio.run(module.main()) == 1
    assert "--yes" in capsys.readouterr().out
