"""Job offer analysis and profile comparison.

Comparison uses only the stored profile; it never invents experience and never
produces a compatibility score.
"""

import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import CandidateProfile, JobDescription
from app.schemas.candidate import JobAnalysis, OfferComparison, SkillMatch
from app.services.llm import UsageContext, complete_json
from app.workflows.prompts import build_prompt

PROMPT_VERSION = "offer-analysis-v1"


async def analyse_offer(user_id, language: str, title: str, company: str | None, text: str) -> JobAnalysis:
    variables = {
        "language": language,
        "title": title,
        "company": company or "n/a",
        "description": text[:8000],
    }
    analysis, _ = await complete_json(
        build_prompt("job_analysis_system", **variables),
        build_prompt("job_analysis_user", **variables),
        JobAnalysis,
        900,
        UsageContext(task="analyze_job", prompt_version=PROMPT_VERSION, user_id=user_id, language=language),
    )
    return analysis


def _normalise(value: str) -> str:
    return re.sub(r"[^a-z0-9+#. ]", " ", value.lower()).strip()


def compare_profile(profile: CandidateProfile | None, analysis: JobAnalysis) -> OfferComparison:
    skills = [_normalise(skill) for skill in (profile.skills_json if profile else [])]
    experiences = profile.experience_json if profile else []
    experience_text = " ".join(
        f"{entry.get('role', '')} {entry.get('organization', '')} {entry.get('summary', '')}"
        for entry in experiences
    ).lower()

    matched: list[SkillMatch] = []
    missing: list[SkillMatch] = []
    for skill in analysis.required_skills + analysis.preferred_skills:
        needle = _normalise(skill)
        if not needle:
            continue
        found_in_skills = any(
            needle == value or needle in value or value in needle for value in skills if value
        )
        found_in_experience = needle in experience_text
        if found_in_skills or found_in_experience:
            evidence = "Compétences du profil" if found_in_skills else "Mentionnée dans une expérience"
            matched.append(SkillMatch(skill=skill, present=True, evidence=evidence))
        else:
            missing.append(SkillMatch(skill=skill, present=False))

    relevant = [
        f"{entry.get('role', 'Expérience')}"
        + (f" — {entry.get('organization')}" if entry.get("organization") else "")
        for entry in experiences
        if any(
            word in f"{entry.get('role', '')} {entry.get('summary', '')}".lower()
            for word in [_normalise(skill) for skill in analysis.keywords[:8]]
            if word
        )
    ][:5]

    improvements = []
    if missing:
        improvements.append("Compléter le profil sur : " + ", ".join(item.skill for item in missing[:5]))
    if not experiences:
        improvements.append("Ajouter au moins une expérience ou un projet concret.")
    if not relevant and experiences:
        improvements.append("Détailler les résultats obtenus dans vos expériences.")

    technical_topics = [f"Maîtrise de {skill}" for skill in analysis.required_skills[:5]]
    behavioral_topics = [
        "Un exemple concret de résolution de problème",
        "Une situation de travail en équipe",
        "Une priorité conflictuelle et votre arbitrage",
    ]
    summary = (
        f"{len(matched)} compétences du poste déjà présentes, {len(missing)} à renforcer."
        if analysis.required_skills or analysis.preferred_skills
        else "Analyse de l'offre indisponible : lancez l'analyse pour obtenir un comparatif."
    )
    return OfferComparison(
        matched_skills=matched[:20],
        missing_skills=missing[:20],
        relevant_experiences=relevant,
        improvement_areas=improvements,
        technical_topics=technical_topics,
        behavioral_topics=behavioral_topics,
        preparation_summary=summary,
    )


async def analyse_and_store(db: AsyncSession, job: JobDescription) -> JobDescription:
    analysis = await analyse_offer(job.user_id, "fr", job.title, job.company, job.description_text)
    job.analysis_json = analysis.model_dump()
    await db.commit()
    await db.refresh(job)
    return job


async def compare_offer(db: AsyncSession, job: JobDescription) -> OfferComparison:
    if not job.analysis_json:
        job = await analyse_and_store(db, job)
    analysis = JobAnalysis.model_validate(job.analysis_json)
    profile = await db.scalar(select(CandidateProfile).where(CandidateProfile.user_id == job.user_id))
    return compare_profile(profile, analysis)
