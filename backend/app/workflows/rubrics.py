"""Versioned rubrics as plain data. No numeric scores anywhere."""

from typing import Literal

LEVELS = ("not_demonstrated", "partially_demonstrated", "solid", "strong")
Level = Literal["not_demonstrated", "partially_demonstrated", "solid", "strong"]

RUBRICS: dict[str, dict] = {
    "technical-practice-v1": {
        "version": "technical-practice-v1",
        "interview_type": "technical",
        "dimensions": {
            "technical_correctness": {
                "description": "Accuracy of concepts, constraints and proposed solution.",
                "levels": {
                    "not_demonstrated": "No correct technical content is stated.",
                    "partially_demonstrated": "Some correct concepts, with errors or major gaps.",
                    "solid": "Mostly correct concepts and reasonable trade-offs.",
                    "strong": "Correct, precise concepts with explicit trade-offs.",
                },
            },
            "relevance": {
                "description": "Whether the answer addresses the question asked.",
                "levels": {
                    "not_demonstrated": "The answer does not address the question.",
                    "partially_demonstrated": "Partially related, with digressions.",
                    "solid": "Directly answers the question.",
                    "strong": "Directly answers and addresses the implicit intent.",
                },
            },
            "completeness": {
                "description": "Whether the key parts, steps or edge cases are covered.",
                "levels": {
                    "not_demonstrated": "Key parts are missing.",
                    "partially_demonstrated": "Some key parts are covered.",
                    "solid": "Most important parts are covered.",
                    "strong": "Key parts and relevant edge cases are covered.",
                },
            },
            "reasoning": {
                "description": "Whether the candidate explains why, with justification.",
                "levels": {
                    "not_demonstrated": "No justification is given.",
                    "partially_demonstrated": "A justification is mentioned but not developed.",
                    "solid": "Clear justification for the main choices.",
                    "strong": "Justified reasoning with compared alternatives.",
                },
            },
            "structure": {
                "description": "Whether the answer is understandable and logically ordered.",
                "levels": {
                    "not_demonstrated": "The answer is hard to follow.",
                    "partially_demonstrated": "Some order, with unclear transitions.",
                    "solid": "Logical sequence with a clear conclusion.",
                    "strong": "Clear structure that highlights the main point first.",
                },
            },
        },
    },
    "behavioral-practice-v1": {
        "version": "behavioral-practice-v1",
        "interview_type": "behavioral",
        "dimensions": {
            "situation": {
                "description": "Clarity of the context and the challenge.",
                "levels": {
                    "not_demonstrated": "No situation is described.",
                    "partially_demonstrated": "The context is vague.",
                    "solid": "The context and challenge are clear.",
                    "strong": "A concrete context with relevant constraints.",
                },
            },
            "task": {
                "description": "Clarity of the candidate's responsibility.",
                "levels": {
                    "not_demonstrated": "No responsibility is stated.",
                    "partially_demonstrated": "The responsibility is implied.",
                    "solid": "The candidate's responsibility is explicit.",
                    "strong": "Responsibility and success criteria are explicit.",
                },
            },
            "action": {
                "description": "Specific actions taken by the candidate.",
                "levels": {
                    "not_demonstrated": "No action is described.",
                    "partially_demonstrated": "Actions are generic.",
                    "solid": "Specific actions are described.",
                    "strong": "Specific actions with reasoning behind them.",
                },
            },
            "result": {
                "description": "Outcome and its evidence.",
                "levels": {
                    "not_demonstrated": "No outcome is given.",
                    "partially_demonstrated": "The outcome is vague.",
                    "solid": "A concrete outcome is stated.",
                    "strong": "A concrete, measurable outcome is stated.",
                },
            },
            "reflection": {
                "description": "What the candidate learned or would change.",
                "levels": {
                    "not_demonstrated": "No reflection is offered.",
                    "partially_demonstrated": "A generic lesson is mentioned.",
                    "solid": "A specific lesson is articulated.",
                    "strong": "A specific lesson with a concrete change for the future.",
                },
            },
        },
    },
    "hr-practice-v1": {
        "version": "hr-practice-v1",
        "interview_type": "hr",
        "dimensions": {
            "relevance": {
                "description": "Whether the answer addresses the question asked.",
                "levels": {
                    "not_demonstrated": "The answer does not address the question.",
                    "partially_demonstrated": "Partially related, with digressions.",
                    "solid": "Directly answers the question.",
                    "strong": "Directly answers and addresses the implicit intent.",
                },
            },
            "clarity": {
                "description": "Whether the motivation or position is clearly expressed.",
                "levels": {
                    "not_demonstrated": "The message is unclear.",
                    "partially_demonstrated": "The message is partly clear.",
                    "solid": "The message is clear.",
                    "strong": "The message is clear and well supported by examples.",
                },
            },
            "structure": {
                "description": "Whether the answer is understandable and logically ordered.",
                "levels": {
                    "not_demonstrated": "The answer is hard to follow.",
                    "partially_demonstrated": "Some order, with unclear transitions.",
                    "solid": "Logical sequence with a clear conclusion.",
                    "strong": "Clear structure that highlights the main point first.",
                },
            },
            "evidence": {
                "description": "Whether claims are supported by concrete examples.",
                "levels": {
                    "not_demonstrated": "No example is given.",
                    "partially_demonstrated": "An example is mentioned without detail.",
                    "solid": "A concrete example supports the claim.",
                    "strong": "Several concrete examples support the claim.",
                },
            },
        },
    },
    "situational-practice-v1": {
        "version": "situational-practice-v1",
        "interview_type": "situational",
        "dimensions": {
            "relevance": {
                "description": "Whether the answer addresses the scenario.",
                "levels": {
                    "not_demonstrated": "The answer does not address the scenario.",
                    "partially_demonstrated": "Partially related.",
                    "solid": "Directly addresses the scenario.",
                    "strong": "Directly addresses the scenario and its constraints.",
                },
            },
            "reasoning": {
                "description": "Whether the proposed approach is justified.",
                "levels": {
                    "not_demonstrated": "No justification is given.",
                    "partially_demonstrated": "A justification is mentioned but not developed.",
                    "solid": "Clear justification for the main choice.",
                    "strong": "Justified reasoning with compared alternatives.",
                },
            },
            "completeness": {
                "description": "Whether key steps and risks are covered.",
                "levels": {
                    "not_demonstrated": "Key steps are missing.",
                    "partially_demonstrated": "Some steps are covered.",
                    "solid": "Most steps are covered.",
                    "strong": "Steps, risks and follow-up are covered.",
                },
            },
            "structure": {
                "description": "Whether the answer is understandable and logically ordered.",
                "levels": {
                    "not_demonstrated": "The answer is hard to follow.",
                    "partially_demonstrated": "Some order, with unclear transitions.",
                    "solid": "Logical sequence with a clear conclusion.",
                    "strong": "Clear structure that highlights the main point first.",
                },
            },
        },
    },
}


def rubric_for(interview_type: str) -> dict:
    for rubric in RUBRICS.values():
        if rubric["interview_type"] == interview_type:
            return rubric
    raise KeyError(f"No rubric is defined for interview type {interview_type!r}.")
