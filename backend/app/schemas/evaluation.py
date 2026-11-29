from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.workflows.rubrics import LEVELS

Level = Literal["not_demonstrated", "partially_demonstrated", "solid", "strong"]


class DimensionEvaluation(BaseModel):
    name: str = Field(min_length=1, max_length=48)
    level: Level
    evidence: list[str] = Field(default_factory=list, max_length=5)
    improvement: str | None = Field(default=None, max_length=300)


LEVEL_LABELS = {
    "strong": "Excellent",
    "solid": "Good",
    "partially_demonstrated": "Needs improvement",
    "not_demonstrated": "Insufficient",
}


class EvaluationOutput(BaseModel):
    status: Literal["ok", "unavailable"]
    reason: str = Field(default="", max_length=200)
    dimensions: list[DimensionEvaluation] = Field(default_factory=list, max_length=8)
    strengths: list[str] = Field(default_factory=list, max_length=5)
    weaknesses: list[str] = Field(default_factory=list, max_length=5)
    limitations: list[str] = Field(default_factory=list, max_length=5)

    @model_validator(mode="after")
    def require_evidence_above_not_demonstrated(self) -> "EvaluationOutput":
        if self.status == "ok":
            for dimension in self.dimensions:
                if dimension.level != LEVELS[0] and not dimension.evidence:
                    raise ValueError(f"Evidence is required for {dimension.name} at level {dimension.level}.")
        return self


class ReportOutput(BaseModel):
    summary: str = Field(min_length=1, max_length=2000)
    strengths: list[str] = Field(default_factory=list, max_length=8)
    improvement_areas: list[str] = Field(default_factory=list, max_length=8)
    practice_suggestions: list[str] = Field(default_factory=list, max_length=8)
    limitations: list[str] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def reject_hiring_claims(self) -> "ReportOutput":
        banned = ("hire", "hired", "hiring", "employability", "recrut", "embauche", "employabilité")
        text = " ".join(
            [self.summary, *self.strengths, *self.improvement_areas, *self.practice_suggestions]
        ).lower()
        for word in banned:
            if word in text:
                raise ValueError(f"The report must not mention hiring or employability ({word!r}).")
        return self
