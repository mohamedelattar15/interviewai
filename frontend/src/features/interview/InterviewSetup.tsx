"use client";

import Link from "next/link";

import type { ConsentStatus } from "@/shared/api/candidate";
import type { Difficulty, InterviewType, Language } from "@/shared/api/interviews";
import type { SpeechCapabilities } from "@/shared/voice/browserVoice";

export type InterviewStatus =
  | "idle"
  | "starting"
  | "speaking"
  | "listening"
  | "reviewing"
  | "submitting"
  | "error"
  | "finished";

export function InterviewSetup({
  capabilities,
  consent,
  consentPending,
  busy,
  status,
  error,
  notice,
  hasProfileContext,
  jobsCount,
  interviewType,
  difficulty,
  maxQuestions,
  onInterviewTypeChange,
  onDifficultyChange,
  onMaxQuestionsChange,
  onAcceptNotice,
  onDecideRetention,
  onStart,
}: {
  capabilities: SpeechCapabilities | null;
  consent: ConsentStatus | null;
  consentPending: boolean;
  busy: boolean;
  status: InterviewStatus;
  error: string;
  notice: string;
  hasProfileContext: boolean | null;
  jobsCount: number;
  interviewType: InterviewType;
  difficulty: Difficulty;
  maxQuestions: number;
  onInterviewTypeChange: (value: InterviewType) => void;
  onDifficultyChange: (value: Difficulty) => void;
  onMaxQuestionsChange: (value: number) => void;
  onAcceptNotice: () => Promise<void>;
  onDecideRetention: (decision: "granted" | "declined") => Promise<void>;
  onStart: () => Promise<void>;
}) {
  return (
    <div className="stack" style={{ marginTop: 20 }}>
      <p className="notice">
        {!capabilities
          ? "Vérification des capacités du navigateur…"
          : capabilities.recognition
            ? "Reconnaissance vocale disponible."
            : "Reconnaissance vocale indisponible : répondez par écrit."}{" "}
        {capabilities &&
          (capabilities.voice
            ? "Les questions seront lues à voix haute."
            : "Aucune voix détectée : les questions seront affichées à l’écrit.")}
      </p>
      <p className="muted">
        Certains navigateurs envoient l’audio de reconnaissance à un service distant. L’entretien est
        tour par tour : la question suivante arrive après chaque réponse confirmée.
      </p>
      {hasProfileContext === false || (hasProfileContext !== null && jobsCount === 0) ? (
        <p className="notice">
          Astuce : ajoutez votre CV et l’offre d’emploi visée dans{" "}
          <Link href="/profile">Profil &amp; CV</Link> pour obtenir des questions ciblées.
        </p>
      ) : null}
      {consent && consent.processing !== "granted" && (
        <div className="consent-box">
          <strong>Avis de confidentialité</strong>
          <div className="consent-text">{consent.notice_text}</div>
          <button className="primary" onClick={() => void onAcceptNotice()}>
            J’ai lu l’avis et j’accepte
          </button>
        </div>
      )}
      {consent?.processing === "granted" && consent.history_retention === null && (
        <div className="consent-box">
          <strong>Conserver l’historique ?</strong>
          <p className="muted">
            Vos réponses et rapports resteront consultables après l’entretien. Sinon, ils sont
            supprimés à la fin.
          </p>
          <div className="row">
            <button onClick={() => void onDecideRetention("granted")}>Conserver</button>
            <button onClick={() => void onDecideRetention("declined")}>Ne pas conserver</button>
          </div>
        </div>
      )}
      <div className="field-row">
        <div>
          <label htmlFor="interview-type">Type d’entretien</label>
          <div className="field-frame">
            <select
              id="interview-type"
              value={interviewType}
              onChange={(event) => onInterviewTypeChange(event.target.value as InterviewType)}
            >
              <option value="technical">Technique</option>
              <option value="hr">RH / motivation</option>
              <option value="behavioral">Comportemental</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="difficulty">Niveau</label>
          <div className="field-frame">
            <select
              id="difficulty"
              value={difficulty}
              onChange={(event) => onDifficultyChange(event.target.value as Difficulty)}
            >
              <option value="beginner">Débutant</option>
              <option value="intermediate">Intermédiaire</option>
              <option value="advanced">Avancé</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="max-questions">Nombre de questions</label>
          <div className="field-frame">
            <select
              id="max-questions"
              value={maxQuestions}
              onChange={(event) => onMaxQuestionsChange(Number(event.target.value))}
            >
              {[3, 5, 8, 10].map((count) => (
                <option key={count} value={count}>
                  {count} questions
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <div className="row">
        <button className="primary" onClick={() => void onStart()} disabled={busy || consentPending}>
          {status === "starting" ? "Préparation…" : "Commencer l’entretien"}
        </button>
      </div>
      {error && <p className="notice" role="status">{error}</p>}
      {notice && <p className="success-note" role="status">{notice}</p>}
    </div>
  );
}

export const STATUS_LABELS: Record<InterviewStatus, string> = {
  idle: "Prêt",
  starting: "Préparation",
  speaking: "Question lue à voix haute",
  listening: "À vous de répondre",
  reviewing: "Relisez votre réponse",
  submitting: "Envoi en cours",
  error: "Action requise",
  finished: "Entretien terminé",
};

export type { Language };
