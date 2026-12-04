"use client";

import { useEffect, useId, useRef } from "react";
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
  const id = useId();
  const questionId = id + "-question";
  const answerId = id + "-answer";
  const hintId = id + "-hint";
  const question = useRef<HTMLHeadingElement>(null);
  const answer = useRef<HTMLTextAreaElement>(null);
  const primaryAction = useRef<HTMLButtonElement>(null);
  const finishAction = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<"answer" | "microphone" | null>(null);
  const lastTurn = useRef<string | null>(null);
  const lastStatus = useRef(status);
  const turnKey = turn ? [turn.turn_id, turn.kind].join(":") : null;

  const listening = status === "listening";
  const finished = status === "finished";
  const retrying = status === "error" && hasPendingAnswer;
  const canEdit = !finished && !busy && !listening && !hasPendingAnswer;
  const canConfirm = canEdit && Boolean(confirmedTranscript.trim());
  const questionNumber = Math.min(questionIndex, maxQuestions);
  const progress = maxQuestions > 0 ? questionNumber / maxQuestions : 0;

  useEffect(() => {
    const previousStatus = lastStatus.current;
    lastStatus.current = status;

    if (turnKey && lastTurn.current !== turnKey) {
      lastTurn.current = turnKey;
      focusNext.current = null;
      question.current?.focus();
      return;
    }
    if (previousStatus !== status && retrying) {
      primaryAction.current?.focus();
      return;
    }
    if (previousStatus === "ending" && status === "error") {
      finishAction.current?.focus();
      return;
    }
    if (focusNext.current === "answer" && canEdit) {
      focusNext.current = null;
      answer.current?.focus();
    } else if (focusNext.current === "microphone" && listening) {
      focusNext.current = null;
      primaryAction.current?.focus();
    }
  }, [canEdit, listening, retrying, status, turnKey]);

  function returnToAnswer(action: () => void) {
    if (canEdit) answer.current?.focus();
    else focusNext.current = "answer";
    action();
  }

  if (!turn) return error ? <p className="notice" role="alert">{error}</p> : null;

  const questionHeading = (
    <h1 ref={question} id={questionId} tabIndex={-1} className={styles.question} lang={turn.language}>
      {turn.text}
    </h1>
  );

  return (
    <div className={styles.session}>
      <section className={styles.workspace} aria-labelledby={questionId}>
        <header className={styles.toolbar}>
          {!finished && (
            <div className={styles.progress}>
              <span>Question {questionNumber} sur {maxQuestions}</span>
              <span className={styles.progressTrack} aria-hidden="true">
                <span className={styles.progressFill} style={{ transform: "scaleX(" + progress + ")" }} />
              </span>
            </div>
          )}
          <p className={styles.status} data-listening={listening} data-error={status === "error"} role="status">
            {listening && <span className={styles.listeningDot} aria-hidden="true" />}
            {listening ? "Micro ouvert" : STATUS_LABELS[status]}
          </p>
        </header>
        {finished ? (
          <div className={styles.finished}>
            {questionHeading}
            {error && <p className="notice" role="alert">{error}</p>}
            {finishedActions && <div className={styles.actions}>{finishedActions}</div>}
          </div>
        ) : (
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              if (canConfirm) onConfirm();
            }}
          >
            <div className={styles.workArea}>
              <div className={styles.questionPanel}>{questionHeading}</div>
              <div className={styles.answer}>
                <label htmlFor={answerId}>Votre réponse</label>
                <textarea
                  ref={answer}
                  id={answerId}
                  aria-describedby={hintId}
                  lang={turn.language}
                  rows={4}
                  maxLength={5000}
                  value={confirmedTranscript}
                  onChange={(event) => onTranscriptChange(event.target.value)}
                  readOnly={!canEdit}
                  tabIndex={canEdit ? undefined : -1}
                  placeholder={listening ? "Votre transcription apparaîtra ici…" : "Saisissez votre réponse ici…"}
                  onKeyDown={(event) => {
                    if (
                      canConfirm && event.key === "Enter" && (event.ctrlKey || event.metaKey) &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      onConfirm();
                    }
                  }}
                />
                <p id={hintId} className={styles.hint}>
                  {listening
                    ? "Arrêtez l’écoute pour corriger la transcription."
                    : canEdit
                      ? "Relisez votre réponse avant de l’envoyer."
                      : "Votre réponse reste visible pendant le traitement."}
                  {canEdit && <span className={styles.shortcut}>Ctrl ou ⌘ + Entrée</span>}
                </p>
                {error && <p className={styles.error} role="alert">{error}</p>}
              </div>
            </div>
            <div className={styles.actions}>
              {listening ? (
                <button
                  ref={primaryAction}
                  className="primary"
                  type="button"
                  onClick={() => returnToAnswer(onStopListening)}
                >
                  Arrêter l’écoute
                </button>
              ) : retrying ? (
                <button ref={primaryAction} className="primary" type="button" onClick={onRetryPending}>
                  Réessayer l’envoi
                </button>
              ) : (
                <button
                  ref={primaryAction}
                  className="primary"
                  type="submit"
                  aria-keyshortcuts="Control+Enter Meta+Enter"
                  disabled={!canConfirm}
                >
                  {status === "submitting" ? "Envoi…" : "Confirmer la réponse"}
                </button>
              )}
              {canUseMicrophone && !busy && !listening && !hasPendingAnswer && (
                <button type="button" onClick={() => {
                  focusNext.current = "microphone";
                  onResumeListening();
                }}>
                  Reprendre l’écoute
                </button>
              )}
              {!busy && inputMethod === "speech" && !hasPendingAnswer && (
                <button type="button" onClick={() => returnToAnswer(onSwitchToTyping)}>Saisir la réponse</button>
              )}
              <button ref={finishAction} className={styles.finish} type="button" onClick={onFinish} disabled={busy}>
                Terminer
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
