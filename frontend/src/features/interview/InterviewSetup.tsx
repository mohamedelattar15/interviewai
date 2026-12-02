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
  | "ending"
  | "error"
  | "finished";

export function InterviewSetup({
  capabilities,
  consent,
  consentPending,
  busy,
  status,
  error,
  hasProfileContext,
  jobsCount,
  profileSummary,
  activeJob,
  activeJobSkills = [],
  resumableId = null,
  recentImprovements = [],
  language,
  onLanguageChange,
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
  hasProfileContext: boolean | null;
  jobsCount: number;
  profileSummary: string;
  activeJob: string | null;
  activeJobSkills?: string[];
  resumableId?: string | null;
  recentImprovements?: string[];
  language: Language;
  onLanguageChange?: (language: Language) => void;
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
    <div className="interview-setup">
      <div className="page-title">
        <h1>Votre prochain entretien</h1>
      </div>
      <p className="muted interview-voice-note">
        {!capabilities
          ? "Vérification des capacités du navigateur…"
          : capabilities.recognition
            ? "Répondez à l’oral ou par écrit."
            : "Reconnaissance vocale indisponible : répondez par écrit."}{" "}
        {capabilities && !capabilities.voice && "Aucune voix détectée : les questions seront affichées à l’écrit."}
        {capabilities?.recognition && " Certains navigateurs transmettent l’audio à leur service vocal."}
      </p>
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
      <div className="field-row interview-fields">
        {onLanguageChange && (
          <div>
            <label htmlFor="language">Langue</label>
            <div className="field-frame">
              <select
                id="language"
                value={language}
                onChange={(event) => onLanguageChange(event.target.value as Language)}
                disabled={busy}
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
        )}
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
        {resumableId && <Link href={`/?resume=${resumableId}`}>Reprendre l’entretien interrompu</Link>}
      </div>
      {error && <p className="notice" role="status">{error}</p>}
      <details className="recap">
        <summary>Détails de préparation</summary>
        <dl className="recap-list">
          <div>
            <dt>Offre visée</dt>
            <dd>{activeJob ?? "Aucune offre active"}</dd>
          </div>
          <div>
            <dt>Profil</dt>
            <dd>{profileSummary || "Profil vide"}</dd>
          </div>
        </dl>
        {(hasProfileContext === false || jobsCount === 0) && (
          <p className="muted">
            Complétez votre <Link href="/profile">profil</Link> ou ajoutez une{" "}
            <Link href="/job">offre</Link> pour obtenir des questions plus ciblées.
          </p>
        )}
        {activeJobSkills.length > 0 && (
          <p className="item-meta">
            <strong>Compétences clés de l’offre à préparer :</strong> {activeJobSkills.join(" · ")}
          </p>
        )}
        {recentImprovements.length > 0 && (
          <p className="item-meta">
            <strong>Axes à retravailler (dernier rapport) :</strong> {recentImprovements.join(" · ")}
          </p>
        )}
      </details>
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
  ending: "Clôture en cours",
  error: "Action requise",
  finished: "Entretien terminé",
};

export type { Language };
