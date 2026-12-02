import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { InterviewPanel } from "@/features/interview/InterviewPanel";
import * as api from "@/shared/api/interviews";
import * as candidate from "@/shared/api/candidate";
import * as voice from "@/shared/voice/browserVoice";

const turn = {
  turn_id: "turn-1",
  question_id: "question-1",
  kind: "question" as const,
  text: "Parlez-moi d'un projet.",
  language: "fr" as const,
};

function mockVoice(recognition: boolean, voiceAvailable: boolean) {
  vi.spyOn(voice, "speechInputAvailable").mockReturnValue(recognition);
  vi.spyOn(voice, "speechOutputAvailable").mockReturnValue(voiceAvailable);
  vi.spyOn(voice, "hasVoice").mockReturnValue(voiceAvailable);
  vi.spyOn(voice, "speak").mockResolvedValue(undefined);
  vi.spyOn(voice, "createSpeechInput").mockReturnValue({ start: vi.fn(), stop: vi.fn() });
}

describe("InterviewPanel", () => {
  beforeEach(() => {
    vi.spyOn(candidate, "getConsent").mockResolvedValue({
      notice_version: "v1",
      notice_text: "Avis de test.",
      processing: "granted",
      history_retention: "granted",
    });
    vi.spyOn(candidate, "saveConsent").mockResolvedValue({
      notice_version: "v1",
      notice_text: "Avis de test.",
      processing: "granted",
      history_retention: "granted",
    });
    vi.spyOn(api, "createInterview").mockResolvedValue({ id: "interview-1" });
    vi.spyOn(api, "startInterview").mockResolvedValue({
      accepted: true,
      interview_id: "interview-1",
      status: "active",
      turn,
      progress: { question_index: 1, max_questions: 3 },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("explains the typed fallback when speech recognition is missing", async () => {
    mockVoice(false, false);
    render(<InterviewPanel language="fr" />);
    expect(await screen.findByText(/Reconnaissance vocale indisponible/)).toBeInTheDocument();
    expect(screen.getByText(/Aucune voix/)).toBeInTheDocument();
  });

  it("disables confirmation while submitting and reuses the event id on retry", async () => {
    mockVoice(true, false);
    const submit = vi
      .spyOn(api, "submitAnswer")
      .mockRejectedValueOnce(new Error("Envoi impossible."))
      .mockResolvedValueOnce({
        accepted: true,
        interview_id: "interview-1",
        status: "complete",
        turn: { ...turn, kind: "closing", text: "Terminé." },
        progress: { question_index: 3, max_questions: 3 },
      });
    const user = userEvent.setup();
    render(<InterviewPanel language="fr" />);

    await user.click(screen.getByRole("button", { name: /Commencer/ }));
    await user.click(await screen.findByRole("button", { name: "Saisir la réponse" }));
    const field = await screen.findByLabelText(/Votre r.ponse/);
    await user.type(field, "Un projet test.");
    await user.click(screen.getByRole("button", { name: /Confirmer la r.ponse/ }));

    await screen.findByText("Envoi impossible.");
    await user.click(screen.getByRole("button", { name: /essayer l.envoi/ }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    expect(submit.mock.calls[0][1].event_id).toBe(submit.mock.calls[1][1].event_id);
    expect(await screen.findByText("Terminé.")).toBeInTheDocument();
  });

  it("restores an active question and keeps the draft if ending the interview fails", async () => {
    mockVoice(false, false);
    const load = vi.spyOn(api, "getInterview").mockResolvedValue({
      id: "interview-5",
      status: "active",
      language: "fr",
      interview_type: "technical",
      difficulty: "intermediate",
      max_questions: 8,
      created_at: "2026-12-01T00:00:00Z",
      started_at: "2026-12-01T00:00:00Z",
      finished_at: null,
      turns: [turn],
      answers: [],
      current_turn: turn,
      progress: { question_index: 5, max_questions: 8 },
    });
    const end = vi.spyOn(api, "endInterview")
      .mockRejectedValueOnce(new Error("API indisponible."))
      .mockResolvedValueOnce({
        accepted: true,
        interview_id: "interview-5",
        status: "complete",
        turn: { ...turn, kind: "closing", text: "Entretien clos." },
        progress: { question_index: 5, max_questions: 8 },
      });
    const user = userEvent.setup();
    render(<InterviewPanel language="fr" resumeId="interview-5" />);

    expect(await screen.findByText("Question 5 sur 8")).toBeInTheDocument();
    expect(load).toHaveBeenCalledWith("interview-5");
    expect(api.createInterview).not.toHaveBeenCalled();
    expect(voice.createSpeechInput).not.toHaveBeenCalled();
    const draft = screen.getByLabelText("Votre réponse");
    await user.type(draft, "Ma réponse en cours.");
    await user.click(screen.getByRole("button", { name: "Terminer" }));
    const dialog = screen.getByRole("dialog", { name: "Terminer l’entretien ?" });
    expect(dialog).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    expect(end).not.toHaveBeenCalled();
    expect(draft).toHaveValue("Ma réponse en cours.");

    await user.click(screen.getByRole("button", { name: "Terminer" }));
    await user.click(screen.getByRole("button", { name: "Terminer l’entretien" }));
    expect(await screen.findByText("API indisponible.")).toBeInTheDocument();
    expect(draft).toHaveValue("Ma réponse en cours.");

    await user.click(screen.getByRole("button", { name: "Terminer" }));
    await user.click(screen.getByRole("button", { name: "Terminer l’entretien" }));
    expect(await screen.findByText("Entretien clos.")).toBeInTheDocument();
    expect(end.mock.calls).toEqual([["interview-5"], ["interview-5"]]);
    expect(screen.getByRole("link", { name: /historique/i })).toHaveAttribute(
      "href", "/history?session=interview-5",
    );
  });

  it("shows contextual recommendations for active job skills, interrupted sessions, and recent reports", async () => {
    mockVoice(true, true);
    vi.spyOn(candidate, "listJobDescriptions").mockResolvedValue([
      {
        id: "job-1",
        title: "Backend Engineer",
        company: "Acme",
        description_text: "Build FastAPI services.",
        is_active: true,
        is_favorite: false,
        analysis: {
          required_skills: ["Python", "FastAPI"],
          preferred_skills: [],
          responsibilities: [],
          required_experience: "",
          education: "",
          keywords: [],
        },
        created_at: "2026-12-01T00:00:00Z",
      },
    ]);
    vi.spyOn(candidate, "getProfile").mockResolvedValue({
      id: "user-1",
      headline: "Dev Python",
      skills: ["Python"],
      experience: [],
      education: [],
      projects: [],
      updated_at: null,
    });
    vi.spyOn(api, "listInterviews").mockResolvedValue([
      {
        id: "active-1",
        status: "active",
        language: "fr",
        interview_type: "technical",
        difficulty: "intermediate",
        max_questions: 3,
        created_at: "2026-12-01T00:00:00Z",
        started_at: "2026-12-01T00:00:00Z",
        finished_at: null,
      },
      {
        id: "done-1",
        status: "complete",
        language: "fr",
        interview_type: "technical",
        difficulty: "intermediate",
        max_questions: 3,
        created_at: "2026-11-30T00:00:00Z",
        started_at: "2026-11-30T00:00:00Z",
        finished_at: "2026-11-30T00:10:00Z",
      },
    ]);
    vi.spyOn(api, "getReport").mockResolvedValue({
      session_id: "done-1",
      summary: "Bon entraînement.",
      strengths: ["Clarté"],
      improvement_areas: ["Exemples chiffrés"],
      practice_suggestions: [],
      per_question: [],
      limitations: [],
      missing_evaluations: 0,
    });

    render(<InterviewPanel language="fr" />);
    expect(await screen.findByText(/Reprendre l’entretien interrompu/)).toBeInTheDocument();
    const details = screen.getByText("Détails de préparation");
    expect(details.closest("details")).not.toHaveAttribute("open");
    await userEvent.click(details);
    expect(screen.getByText(/Python · FastAPI/)).toBeVisible();
    expect(screen.getByText(/Exemples chiffrés/)).toBeVisible();
  });
});
