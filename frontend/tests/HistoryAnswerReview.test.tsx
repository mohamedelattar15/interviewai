import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import HistoryPage from "@/app/history/page";
import { getInterview, getReport, listInterviews, type InterviewDetail } from "@/shared/api/interviews";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/shared/api/interviews", () => ({
  listInterviews: vi.fn(),
  getInterview: vi.fn(),
  getReport: vi.fn(),
}));

const interview = {
  id: "interview",
  status: "complete",
  language: "fr",
  interview_type: "technical",
  difficulty: "intermediate",
  max_questions: 3,
  created_at: "2026-11-01T10:00:00Z",
  started_at: null,
  finished_at: null,
  current_turn: null,
  progress: null,
  turns: [{
    turn_id: "turn",
    question_id: "question",
    kind: "question",
    text: "Pourquoi avez-vous choisi cette architecture ?",
    language: "fr",
  }],
  answers: [{
    question_id: "question",
    transcript_confirmed: "J’ai choisi une file de messages.",
    input_method: "typed",
    created_at: "2026-11-01T10:01:00Z",
  }],
} satisfies InterviewDetail;

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("opens a completed interview and compares a new answer against its saved feedback without another request", async () => {
  const user = userEvent.setup();
  vi.mocked(listInterviews).mockResolvedValue([interview]);
  vi.mocked(getInterview).mockResolvedValue(interview);
  vi.mocked(getReport).mockResolvedValue({
    session_id: interview.id,
    summary: "Bilan de la séance",
    strengths: [],
    improvement_areas: [],
    practice_suggestions: [],
    limitations: [],
    missing_evaluations: 0,
    per_question: [{
      question_id: "question",
      question: interview.turns[0].text,
      levels: { reasoning: "partially_demonstrated", structure: "solid" },
      evidence: [
        {
          name: "reasoning",
          level: "partially_demonstrated",
          evidence: ["La raison du choix n’est pas précisée."],
          improvement: "Expliquez quelle contrainte a motivé ce choix.",
        },
        {
          name: "structure",
          level: "solid",
          evidence: ["La réponse commence par la décision."],
          improvement: null,
        },
      ],
    }],
  });

  render(<HistoryPage />);
  await user.click(await screen.findByRole("button", { name: "Rapport", exact: true }));

  const review = within(await screen.findByRole("region", { name: "Réviser vos réponses" }));
  expect(await review.findByText("Point fort · Structure")).toBeVisible();
  expect(review.getByText("À améliorer · Raisonnement")).toBeVisible();
  await user.click(review.getByRole("button", { name: "Retenter cette question" }));
  const input = review.getByRole("textbox", { name: "Nouvelle réponse" });
  expect(input).toHaveFocus();
  expect(review.getByRole("button", { name: "Comparer mes réponses" })).toBeDisabled();

  const newAnswer = "La file absorbe les pics de charge.";
  await user.type(input, newAnswer);
  await user.click(review.getByRole("button", { name: "Comparer mes réponses" }));

  expect(review.getByRole("heading", { name: "Comparer vos réponses · Raisonnement" })).toHaveFocus();
  expect(review.getByText(interview.answers[0].transcript_confirmed)).toBeVisible();
  expect(review.getByText(newAnswer)).toBeVisible();
  await user.click(review.getByRole("button", { name: "Modifier ma nouvelle réponse" }));
  expect(review.getByRole("textbox", { name: "Nouvelle réponse" })).toHaveValue(newAnswer);
  expect(getReport).toHaveBeenCalledTimes(1);
  expect(getInterview).toHaveBeenCalledTimes(1);
});

it("allows a written retake when the report is unavailable", async () => {
  const user = userEvent.setup();
  vi.mocked(listInterviews).mockResolvedValue([interview]);
  vi.mocked(getInterview).mockResolvedValue(interview);
  vi.mocked(getReport).mockRejectedValue(new Error("REPORT_NOT_READY"));

  render(<HistoryPage />);
  await user.click(await screen.findByRole("button", { name: "Rapport", exact: true }));

  expect(await screen.findByText("Rapport indisponible pour le moment.")).toBeVisible();
  const review = within(screen.getByRole("region", { name: "Réviser vos réponses" }));
  expect(review.getByText("Point à travailler · Pertinence")).toBeVisible();
  await user.click(review.getByRole("button", { name: "Retenter cette question" }));
  expect(review.getByRole("textbox", { name: "Nouvelle réponse" })).toBeVisible();
});
