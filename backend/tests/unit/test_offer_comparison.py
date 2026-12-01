from app.models import CandidateProfile
from app.schemas.candidate import JobAnalysis
from app.services.offer_analysis import compare_profile


def test_comparison_uses_only_profile_evidence() -> None:
    profile = CandidateProfile(
        user_id=None,
        headline="Développeuse",
        skills_json=["Python", "FastAPI", "PostgreSQL"],
        experience_json=[
            {"role": "Développeuse backend", "organization": "ACME", "summary": "API FastAPI et LangGraph"}
        ],
        education_json=[],
    )
    analysis = JobAnalysis(
        required_skills=["Python", "LangGraph", "Kubernetes"],
        preferred_skills=["Docker"],
        keywords=["API", "LangGraph"],
    )
    result = compare_profile(profile, analysis)
    present = {item.skill for item in result.matched_skills}
    missing = {item.skill for item in result.missing_skills}
    assert "Python" in present
    assert "LangGraph" in present
    assert "Kubernetes" in missing
    assert "Docker" in missing
    assert any("Kubernetes" in area for area in result.improvement_areas)
    assert result.preparation_summary.startswith("2 comp")


def test_comparison_without_profile_lists_every_requirement() -> None:
    analysis = JobAnalysis(required_skills=["Go"], preferred_skills=[])
    result = compare_profile(None, analysis)
    assert [item.skill for item in result.missing_skills] == ["Go"]
    assert result.matched_skills == []
    assert any("expérience" in area for area in result.improvement_areas)
