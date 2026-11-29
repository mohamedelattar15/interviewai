"""Background answer evaluation and final report generation.

Evaluation never blocks or fails the interview: errors are stored as status
"failed" and the session continues.
"""

import json
import logging
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.config import get_settings
from app.db.session import SessionFactory
from app.models import AnswerEvaluation, AnswerEvent, InterviewQuestion, InterviewReport, InterviewSession
from app.schemas.evaluation import EvaluationOutput, ReportOutput
from app.services.llm import LLMError, UsageContext, complete_json
from app.workflows.prompts import build_prompt
from app.workflows.rubrics import rubric_for

logger = logging.getLogger("interviewai.evaluation")
EVALUATE_PROMPT_VERSION = "evaluate-v1"
REPORT_PROMPT_VERSION = "report-v1"


def rubric_brief(rubric: dict) -> str:
    return "; ".join(f"{name} ({data['description']})" for name, data in rubric["dimensions"].items())


def validate_dimensions(output: EvaluationOutput, rubric: dict) -> EvaluationOutput:
    allowed = set(rubric["dimensions"])
    for dimension in output.dimensions:
        if dimension.name not in allowed:
            raise ValueError(f"Unknown rubric dimension {dimension.name!r}.")
    return output


async def evaluate_answer(answer_event_id: UUID) -> None:
    async with SessionFactory() as db:
        answer = await db.get(AnswerEvent, answer_event_id)
        if answer is None:
            return
        session = await db.get(InterviewSession, answer.session_id)
        question = await db.get(InterviewQuestion, answer.question_id)
        if session is None or question is None:
            return
        rubric = rubric_for(session.interview_type)
        existing = await db.scalar(
            select(AnswerEvaluation).where(
                AnswerEvaluation.answer_event_id == answer.id,
                AnswerEvaluation.rubric_version == rubric["version"],
            )
        )
        if existing:
            return
        status = "ok"
        dimensions: list = []
        strengths: list[str] = []
        weaknesses: list[str] = []
        limitations: list[str] = []
        transcript = answer.transcript_confirmed.strip()
        if not transcript:
            status = "unavailable"
            limitations = ["The transcript is empty."]
        else:
            variables = {
                "language": session.language,
                "rubric_version": rubric["version"],
                "dimensions": rubric_brief(rubric),
                "question": question.prompt,
                "expected_concepts": "n/a",
                "candidate_answer": transcript,
            }
            try:
                output, usage = await complete_json(
                    build_prompt("evaluate_system", **variables),
                    build_prompt("evaluate_user", **variables),
                    EvaluationOutput,
                    700,
                    UsageContext(
                        task="evaluate",
                        prompt_version=EVALUATE_PROMPT_VERSION,
                        user_id=session.user_id,
                        session_id=session.id,
                        language=session.language,
                    ),
                )
                output = validate_dimensions(output, rubric)
                status = output.status
                dimensions = [dimension.model_dump() for dimension in output.dimensions]
                strengths = output.strengths
                weaknesses = output.weaknesses
                limitations = output.limitations
                logger.info(
                    "llm_usage task=evaluate input_tokens=%s output_tokens=%s retries=%s",
                    usage.input_tokens,
                    usage.output_tokens,
                    usage.retry_count,
                )
            except (LLMError, ValueError) as exc:
                logger.warning("evaluation_failed answer_event_id=%s error=%s", answer.id, type(exc).__name__)
                status = "failed"
                limitations = ["The evaluation could not be completed."]
        db.add(
            AnswerEvaluation(
                answer_event_id=answer.id,
                rubric_version=rubric["version"],
                prompt_version=EVALUATE_PROMPT_VERSION,
                model_name=get_settings().llm_model_fast,
                status=status,
                levels_json={item["name"]: item["level"] for item in dimensions},
                evidence_json={
                    "dimensions": dimensions,
                    "strengths": strengths,
                    "weaknesses": weaknesses,
                    "limitations": limitations,
                },
            )
        )
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()


async def build_report(session_id: UUID) -> dict | None:
    async with SessionFactory() as db:
        session = await db.get(InterviewSession, session_id)
        if session is None:
            return None
        existing = await db.scalar(select(InterviewReport).where(InterviewReport.session_id == session_id))
        if existing:
            return existing.report_json
        questions = await db.scalars(
            select(InterviewQuestion)
            .where(InterviewQuestion.session_id == session_id)
            .order_by(InterviewQuestion.sequence_no)
        )
        per_question = []
        missing = 0
        answered = await db.execute(
            select(AnswerEvent.question_id, AnswerEvaluation)
            .join(AnswerEvaluation, AnswerEvaluation.answer_event_id == AnswerEvent.id)
            .where(AnswerEvent.session_id == session_id)
        )
        by_question = {question_id: evaluation for question_id, evaluation in answered.all()}
        for question in questions:
            row = by_question.get(question.id)
            if row is None:
                missing += 1
                continue
            per_question.append(
                {
                    "question_id": str(question.id),
                    "question": question.prompt,
                    "levels": row.levels_json,
                    "evidence": row.evidence_json.get("dimensions", []),
                }
            )
        compact = json.dumps(per_question, ensure_ascii=False)[:6000]
        variables = {
            "language": session.language,
            "interview_type": session.interview_type,
            "evaluations": compact,
        }
        try:
            output, _ = await complete_json(
                build_prompt("report_system", **variables),
                build_prompt("report_user", **variables),
                ReportOutput,
                1500,
                UsageContext(
                    task="report",
                    prompt_version=REPORT_PROMPT_VERSION,
                    user_id=session.user_id,
                    session_id=session.id,
                    language=session.language,
                ),
            )
        except (LLMError, ValueError) as exc:
            logger.warning("report_failed session_id=%s error=%s", session_id, type(exc).__name__)
            return None
        report = {
            **output.model_dump(),
            "per_question": per_question,
            "missing_evaluations": missing,
            "limitations": [
                *output.limitations,
                "AI-generated, advisory feedback.",
                "Based on the transcripts confirmed by the candidate.",
            ],
        }
        db.add(
            InterviewReport(
                session_id=session_id,
                prompt_version=REPORT_PROMPT_VERSION,
                model_name=get_settings().llm_model_fast,
                report_json=report,
            )
        )
        try:
            await db.commit()
        except IntegrityError:
            await db.rollback()
        return report
