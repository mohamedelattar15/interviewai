"use client";

import type { ReactNode } from "react";
import type { InputMethod, InterviewTurn } from "@/shared/api/interviews";

import { STATUS_LABELS, type InterviewStatus } from "./InterviewSetup";
import styles from "./InterviewSessionView.module.css";

export function InterviewSessionView({
  turn,
  status,
  questionIndex,
  maxQuestions,
  canUseMicrophone,
  confirmedTranscript,
  inputMethod,
  busy,
  error,
  hasPendingAnswer,
  onTranscriptChange,
  onStopListening,
  onResumeListening,
  onSwitchToTyping,
  onConfirm,
  onRetryPending,
  onFinish,
  finishedActions,
}: {
  turn: InterviewTurn | null;
  status: InterviewStatus;
  questionIndex: number;
  maxQuestions: number;
  canUseMicrophone: boolean;
  confirmedTranscript: string;
  inputMethod: InputMethod;
  busy: boolean;
  error: string;
  hasPendingAnswer: boolean;
  onTranscriptChange: (value: string) => void;
  onStopListening: () => void;
  onResumeListening: () => void;
  onSwitchToTyping: () => void;
  onConfirm: () => void;
  onRetryPending: () => void;
  onFinish: () => void;
  finishedActions?: ReactNode;
}) {
  const questionNumber = Math.min(questionIndex, maxQuestions);
  const listening = status === "listening";
  const finished = status === "finished";
  const retrying = status === "error" && hasPendingAnswer;

  return (
    <div className={styles.session}>
      {turn && (
        <>
          <section className={styles.questionPanel} aria-labelledby="current-turn">
            <div className={styles.statusRow}>
              <p className={styles.progressLabel}>Question {questionNumber} sur {maxQuestions}</p>
              <p
                className={styles.status}
                data-listening={listening}
                data-error={status === "error"}
                role="status"
              >
                {listening && <span className={styles.listeningDot} aria-hidden="true" />}
                {listening ? "Micro ouvert, vous pouvez parler" : STATUS_LABELS[status]}
              </p>
            </div>
            <div className={styles.progressTrack} aria-hidden="true">
              <div
                className={styles.progressFill}
                style={{ transform: `scaleX(${maxQuestions > 0 ? questionNumber / maxQuestions : 0})` }}
              />
            </div>
            <h1 id="current-turn" className={styles.question} lang={turn.language}>{turn.text}</h1>
          </section>
          {!finished && (
            <div className={styles.answer}>
              <label htmlFor="transcript">Votre réponse</label>
              <p id="transcript-hint" className={styles.hint}>
                {listening
                  ? "Arrêtez l’écoute pour relire et corriger la transcription."
                  : "Relisez votre réponse avant de l’envoyer."}
              </p>
              <textarea
                id="transcript"
                aria-describedby="transcript-hint"
                rows={4}
                maxLength={5000}
                value={confirmedTranscript}
                onChange={(event) => onTranscriptChange(event.target.value)}
                disabled={busy || listening || hasPendingAnswer}
                placeholder={inputMethod === "speech" ? "Votre transcription apparaîtra ici…" : "Saisissez votre réponse ici…"}
              />
              {error && <p className="notice" role="alert">{error}</p>}
              <div className={styles.actions}>
                {listening ? (
                  <button className="primary" onClick={onStopListening}>Arrêter l’écoute</button>
                ) : retrying ? (
                  <button className="primary" onClick={onRetryPending}>Réessayer l’envoi</button>
                ) : (
                  <button
                    className="primary"
                    onClick={onConfirm}
                    disabled={busy || hasPendingAnswer || !confirmedTranscript.trim()}
                  >
                    {status === "submitting" ? "Envoi…" : "Confirmer la réponse"}
                  </button>
                )}
                {canUseMicrophone && !busy && !listening && !hasPendingAnswer && (
                  <button onClick={onResumeListening}>Reprendre l’écoute</button>
                )}
                {!busy && inputMethod === "speech" && !hasPendingAnswer && (
                  <button onClick={onSwitchToTyping}>Saisir la réponse</button>
                )}
                <button className={styles.finish} onClick={onFinish} disabled={busy}>Terminer</button>
              </div>
            </div>
          )}
        </>
      )}
      {error && (!turn || finished) && <p className="notice" role="alert">{error}</p>}
      {finishedActions && <div className={styles.actions}>{finishedActions}</div>}
    </div>
  );
}
