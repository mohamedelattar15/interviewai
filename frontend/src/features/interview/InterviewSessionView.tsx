"use client";

import type { ReactNode } from "react";
import type { InputMethod, InterviewTurn } from "@/shared/api/interviews";

import { STATUS_LABELS, type InterviewStatus } from "./InterviewSetup";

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

  return (
    <>
      {turn && (
        <div className="stack" style={{ marginTop: 20 }}>
          <div>
            <div className="row between" aria-live="polite">
              <span className="muted">Question {questionNumber} sur {maxQuestions}</span>
              {status === "listening" ? (
                <span className="listening-pill">
                  <span className="listening-dot" aria-hidden="true" />
                  Micro ouvert, vous pouvez parler
                </span>
              ) : (
                <span className={`status status-${status}`}>{STATUS_LABELS[status]}</span>
              )}
            </div>
            <div className="progress-track" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${(questionNumber / maxQuestions) * 100}%` }} />
            </div>
          </div>
          <p className="question">{turn.text}</p>
          {status !== "finished" && (
            <>
              <div>
                <label className="transcript-label" htmlFor="transcript">
                  Votre réponse
                </label>
                <p className="hint">Relisez et corrigez la transcription avant l’envoi.</p>
                <textarea
                  id="transcript"
                  rows={7}
                  maxLength={5000}
                  value={confirmedTranscript}
                  onChange={(event) => onTranscriptChange(event.target.value)}
                  disabled={busy || status === "listening" || hasPendingAnswer}
                  placeholder={
                    inputMethod === "speech"
                      ? "La transcription apparaîtra ici…"
                      : "Saisissez votre réponse ici…"
                  }
                />
              </div>
              <div className="actions">
                {status === "listening" && <button onClick={onStopListening}>Arrêter l’écoute</button>}
                {canUseMicrophone && !busy && status !== "listening" && !hasPendingAnswer && (
                  <button onClick={onResumeListening}>Reprendre l’écoute</button>
                )}
                {!busy && inputMethod === "speech" && !hasPendingAnswer && (
                  <button onClick={onSwitchToTyping}>Saisir la réponse</button>
                )}
                <button
                  className="primary"
                  onClick={onConfirm}
                  disabled={busy || status === "listening" || hasPendingAnswer || !confirmedTranscript.trim()}
                >
                  {status === "submitting" ? "Envoi…" : "Confirmer la réponse"}
                </button>
                {status === "error" && hasPendingAnswer && (
                  <button onClick={onRetryPending}>Réessayer l’envoi</button>
                )}
                <button onClick={onFinish} disabled={busy}>Terminer</button>
              </div>
            </>
          )}
        </div>
      )}
      {error && <p className="notice" role="status">{error}</p>}
      {finishedActions}
    </>
  );
}
