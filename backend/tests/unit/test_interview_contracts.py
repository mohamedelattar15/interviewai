from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.interview import AnswerRequest, CreateInterviewRequest, InterviewDetail
from app.services.interview_runtime import turn_response
from app.workflows.state import InterviewerTurn


class FakeInterview:
    id = uuid4()
    max_questions = 3


def turn(kind: str = "question") -> dict:
    return InterviewerTurn(
        turn_id=str(uuid4()),
        question_id=str(uuid4()),
        kind=kind,
        text="Question?",
        language="en",
    ).model_dump()


def test_answer_request_rejects_blank_confirmed_transcript() -> None:
    with pytest.raises(ValidationError):
        AnswerRequest(
            event_id=uuid4(),
            question_id=uuid4(),
            transcript_raw="",
            transcript_confirmed="   ",
            input_method="typed",
        )


def test_answer_request_trims_confirmed_transcript() -> None:
    payload = AnswerRequest(
        event_id=uuid4(),
        question_id=uuid4(),
        transcript_raw="raw",
        transcript_confirmed="  confirmed answer \n",
        input_method="speech",
    )
    assert payload.transcript_confirmed == "confirmed answer"


def test_answer_request_rejects_oversized_transcripts() -> None:
    with pytest.raises(ValidationError):
        AnswerRequest(
            event_id=uuid4(),
            question_id=uuid4(),
            transcript_raw="x" * 5001,
            transcript_confirmed="answer",
            input_method="typed",
        )


def test_create_interview_enforces_question_and_duration_bounds() -> None:
    with pytest.raises(ValidationError):
        CreateInterviewRequest(max_questions=11)
    with pytest.raises(ValidationError):
        CreateInterviewRequest(duration_limit_seconds=30)
    assert CreateInterviewRequest().max_questions == 3


def test_turn_response_caps_progress_at_max_questions() -> None:
    response = turn_response(
        FakeInterview(), {"question_index": 5, "current_turn": turn(), "status": "active"}
    )
    assert response.progress.question_index == 3
    assert response.accepted is True


def test_interview_detail_requires_answers_list() -> None:
    now = datetime.now(timezone.utc)
    with pytest.raises(ValidationError):
        InterviewDetail(
            id=uuid4(),
            status="complete",
            language="en",
            interview_type="technical",
            difficulty="intermediate",
            max_questions=3,
            created_at=now,
            started_at=now,
            finished_at=now + timedelta(minutes=5),
            turns=[InterviewerTurn.model_validate(turn("closing"))],
        )


def test_profile_projects_accept_publications() -> None:
    from app.schemas.candidate import ProfileUpdate

    profile = ProfileUpdate(
        projects=[
            {"name": "D?tection de fraude", "kind": "project", "summary": "Mod?le XGBoost"},
            {
                "name": "Vision Transformers pour l'imagerie m?dicale",
                "kind": "publication",
                "reference": "Conf?rence X, 2026, doi:10.0000/example",
            },
        ]
    )
    assert [item.kind for item in profile.projects] == ["project", "publication"]
    assert profile.projects[1].reference.startswith("Conf")
    try:
        ProfileUpdate(projects=[{"name": "x", "kind": "thesis"}])
    except ValueError:
        return
    raise AssertionError("unknown project kinds must be rejected")
