from app.schemas.evaluation import EvaluationOutput, ReportOutput
from app.workflows.rubrics import LEVELS, RUBRICS, rubric_for


def test_every_rubric_has_all_level_descriptors() -> None:
    for rubric in RUBRICS.values():
        assert rubric["dimensions"]
        for dimension in rubric["dimensions"].values():
            assert set(dimension["levels"]) == set(LEVELS)


def test_unknown_interview_type_raises() -> None:
    try:
        rubric_for("astrology")
    except KeyError as exc:
        assert "astrology" in str(exc)
    else:
        raise AssertionError("unknown interview types must raise")


def test_evaluation_requires_evidence_above_not_demonstrated() -> None:
    try:
        EvaluationOutput(
            status="ok",
            dimensions=[{"name": "relevance", "level": "solid", "evidence": []}],
        )
    except ValueError:
        return
    raise AssertionError("evidence must be required")


def test_evaluation_allows_not_demonstrated_without_evidence() -> None:
    output = EvaluationOutput(
        status="ok",
        dimensions=[{"name": "relevance", "level": "not_demonstrated", "evidence": []}],
    )
    assert output.dimensions[0].level == "not_demonstrated"


def test_report_rejects_hiring_language() -> None:
    for phrase in ("The candidate would be hired.", "Bon potentiel de recrutement."):
        try:
            ReportOutput(summary=phrase)
        except ValueError:
            continue
        raise AssertionError(f"{phrase!r} must be rejected")


def test_report_accepts_neutral_summary() -> None:
    report = ReportOutput(summary="Structure claire, davantage d'exemples concrets aideraient.")
    assert report.limitations == []
