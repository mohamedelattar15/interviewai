const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8001/api/v1";

export type Language = "en" | "fr" | "es" | "ar";
export type InterviewType = "technical" | "hr" | "behavioral";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type InputMethod = "speech" | "typed";

export interface InterviewTurn {
  turn_id: string;
  question_id: string;
  kind: "opening" | "question" | "follow_up" | "closing";
  text: string;
  language: Language;
}

export interface TurnResponse {
  accepted: boolean;
  interview_id: string;
  status: "active" | "complete";
  turn: InterviewTurn;
  progress: { question_index: number; max_questions: number };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch (cause) {
    if (cause instanceof TypeError) {
      throw new Error(
        `Impossible de joindre l’API (${API_URL}). Vérifiez que le backend et PostgreSQL sont démarrés.`,
      );
    }
    throw cause;
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: { message?: string }; detail?: string }
      | null;
    if (response.status === 401) {
      throw new Error("L’API refuse l’accès. Vérifiez que le mode personnel est activé.");
    }
    throw new Error(body?.error?.message ?? body?.detail ?? "Le serveur ne répond pas pour le moment.");
  }
  return (await response.json()) as T;
}

export async function createInterview(
  options:
    | Language
    | {
        language: Language;
        interview_type?: InterviewType;
        difficulty?: Difficulty;
        max_questions?: number;
      },
): Promise<{ id: string }> {
  const payload =
    typeof options === "string"
      ? { language: options, interview_type: "technical", difficulty: "intermediate", max_questions: 3 }
      : {
          language: options.language,
          interview_type: options.interview_type ?? "technical",
          difficulty: options.difficulty ?? "intermediate",
          max_questions: options.max_questions ?? 3,
        };
  return request("/interviews", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function startInterview(id: string, jobDescriptionId?: string | null): Promise<TurnResponse> {
  return request(`/interviews/${id}/start`, {
    method: "POST",
    body: jobDescriptionId ? JSON.stringify({ job_description_id: jobDescriptionId }) : undefined,
  });
}

export interface InterviewSummary {
  id: string;
  status: string;
  language: Language;
  interview_type: "technical" | "hr" | "behavioral";
  difficulty: string;
  max_questions: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface InterviewDetail extends InterviewSummary {
  turns: InterviewTurn[];
  current_turn: InterviewTurn | null;
  progress: { question_index: number; max_questions: number } | null;
  answers: {
    question_id: string;
    transcript_confirmed: string;
    input_method: InputMethod;
    created_at: string;
  }[];
}

export function submitAnswer(
  id: string,
  answer: {
    event_id: string;
    question_id: string;
    transcript_raw: string;
    transcript_confirmed: string;
    input_method: InputMethod;
    started_at: string;
    completed_at: string;
  },
): Promise<TurnResponse> {
  return request(`/interviews/${id}/answers`, { method: "POST", body: JSON.stringify(answer) });
}

export async function listInterviews(): Promise<InterviewSummary[]> {
  return request("/interviews");
}

export async function getInterview(id: string): Promise<InterviewDetail> {
  return request(`/interviews/${id}`);
}

export function endInterview(id: string): Promise<TurnResponse> {
  return request(`/interviews/${id}/end`, { method: "POST" });
}

export interface QuestionFeedback {
  question_id: string;
  question: string;
  levels: Record<string, string>;
  evidence?: {
    name: string;
    level: string;
    evidence: string[];
    improvement: string | null;
  }[];
}

export interface PracticeReport {
  session_id: string;
  summary: string;
  strengths: string[];
  improvement_areas: string[];
  practice_suggestions: string[];
  per_question: QuestionFeedback[];
  limitations: string[];
  missing_evaluations: number;
}

export function getReport(id: string): Promise<PracticeReport> {
  return request(`/interviews/${id}/report`);
}
