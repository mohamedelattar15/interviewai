"use client";

import type { InputMethod, InterviewTurn } from "@/shared/api/interviews";

import { STATUS_LABELS, type InterviewStatus } from "./InterviewSetup";

export function InterviewSessionView({
  turn,
  status,
  questionIndex,
  confirmedTranscript,
  inputMethod,
  busy,
  error,
  notice,
  hasPendingAnswer,
  onTranscriptChange,
  onStopListening,
  onResumeListening,
  onSwitchToTyping,
  onConfirm,
  onRetryPending,
  onFinish,
}: {
  turn: InterviewTurn | null;
  status: InterviewStatus;
  questionIndex: number;
  confirmedTranscript: string;
  inputMethod: InputMethod;
  busy: boolean;
  error: string;
  notice: string;
  hasPendingAnswer: boolean;
  onTranscriptChange: (value: string) => void;
  onStopListening: () => void;
  onResumeListening: () => void;
  onSwitchToTyping: () => void;
  onConfirm: () => void;
  onRetryPending: () => void;
  onFinish: () => void;
}) {
  return (
    <>
      {turn && (
        <div className="stack" style={{ marginTop: 20 }}>
          <div>
            <div className="row between">
              <span className="muted">Question {Math.min(questionIndex, 3)} sur 3</span>
              {status === "listening" ? (
                <span className="listening-pill">
                  <span className="listening-dot" aria-hidden="true" />
                  Micro ouvert ? parlez
                </span>
              ) : (
                <span className={`status status-${status}`}>{STATUS_LABELS[status]}</span>
              )}
            </div>
            <div className="progress-track" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${Math.min(questionIndex, 3) * (100 / 3)}%` }} />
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
                  value={confirmedTranscript}
                  onChange={(event) => onTranscriptChange(event.target.value)}
                  disabled={busy}
                  placeholder={
                    inputMethod === "speech"
                      ? "La transcription apparaîtra ici…"
                      : "Saisissez votre réponse ici…"
                  }
                />
              </div>
              <div className="actions">
                {status === "listening" && <button onClick={onStopListening}>Arrêter l’écoute</button>}
                {(status === "reviewing" || status === "error") && !hasPendingAnswer && (
                  <button onClick={onResumeListening}>Reprendre l’écoute</button>
                )}
                {status !== "listening" &&
                  status !== "submitting" &&
                  status !== "speaking" &&
                  status !== "starting" && <button onClick={onSwitchToTyping}>Saisir la réponse</button>}
                <button className="primary" onClick={onConfirm} disabled={busy || !confirmedTranscript.trim()}>
                  {status === "submitting" ? "Envoi…" : "Confirmer la réponse"}
                </button>
                {status === "error" && hasPendingAnswer && (
                  <button onClick={onRetryPending}>Réessayer l’envoi</button>
                )}
                <button onClick={onFinish}>Terminer</button>
                {error && /micro|accès|refus/i.test(error) && (
                  <button onClick={onSwitchToTyping}>Continuer par écrit</button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {error && <p className="notice" role="status">{error}</p>}
      {notice && <p className="success-note" role="status">{notice}</p>}
    </>
  );
}
