"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { InterviewType } from "@/shared/api/interviews";
import { InlineMessage } from "@/shared/ui/PageState";

import { DurationPractice } from "./DurationPractice";
import { ExpressComparison } from "./ExpressComparison";
import { ExpressTimer } from "./ExpressTimer";
import { latestExpressAttempt, saveExpressAttempt, type ExpressAttempt } from "./expressAttempts";
import {
  EXPRESS_CRITERIA,
  EXPRESS_TYPES,
  expressQuestions,
  findExpressQuestion,
  type ExpressCriterion,
  type ExpressLanguage,
} from "./expressQuestions";
import styles from "./ExpressPractice.module.css";

export function ExpressPractice({ questionId, defaultLanguage }: {
  questionId: string | null;
  defaultLanguage: ExpressLanguage;
}) {
  const [initial] = useState(() => findExpressQuestion(questionId));
  const [chosenLanguage, setLanguage] = useState<ExpressLanguage | null>(initial?.language ?? null);
  const [type, setType] = useState<InterviewType>(initial?.type ?? "technical");
  const [questionIndex, setQuestionIndex] = useState(() => initial
    ? Math.max(0, expressQuestions(initial.language, initial.type).findIndex(({ id }) => id === initial.id))
    : 0);
  const [withTimer, setWithTimer] = useState(false);
  const [durationPractice, setDurationPractice] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [attempt, setAttempt] = useState<ExpressAttempt | null>(null);
  const [previous, setPrevious] = useState<ExpressAttempt | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">("idle");
  const editor = useRef<HTMLTextAreaElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const durationTrigger = useRef<HTMLButtonElement>(null);
  const language = chosenLanguage ?? defaultLanguage;
  const offer = initial?.offerId ? initial : null;
  const offerHref = offer ? { pathname: "/job", query: { prepare: offer.offerId } } : null;
  const questions = offer ? [offer] : expressQuestions(language, type);
  const question = questions[questionIndex];
  const stage = attempt ? "review" : startedAt === null ? "setup" : "answer";

  useEffect(() => {
    if (stage === "answer") editor.current?.focus();
    if (stage === "review") reviewHeading.current?.focus();
  }, [stage]);

  function start(baseline: ExpressAttempt | null) {
    setLanguage(language);
    setPrevious(baseline);
    setStartedAt(Date.now());
    setDraft("");
    setAttempt(null);
    setSaveStatus("idle");
  }

  function toggleCriterion(id: ExpressCriterion) {
    setSaveStatus("idle");
    setAttempt((current) => current && {
      ...current,
      checked: current.checked.includes(id)
        ? current.checked.filter((item) => item !== id)
        : [...current.checked, id],
    });
  }

  function save(attemptToSave: ExpressAttempt) {
    try {
      saveExpressAttempt(attemptToSave);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  if (durationPractice) {
    return (
      <DurationPractice question={question} onExit={() => {
        setDurationPractice(false);
        window.requestAnimationFrame(() => durationTrigger.current?.focus());
      }} />
    );
  }

  return (
    <div className={styles.flow}>
      <header className="workspace-toolbar">
        <h1>Entraînement express</h1>
        <Link href="/history?mode=express">Mes tentatives</Link>
      </header>
      {stage === "setup" && (
        <>
          <p className="muted">Une question à l’écrit et une auto-évaluation. Aucun appel à une API d’IA.</p>
          {!offer && <div className={styles.fields}>
            <label>
              Type de question
              <select value={type} onChange={(event) => {
                const value = event.target.value;
                if (value === "technical" || value === "hr" || value === "behavioral") {
                  setType(value);
                  setQuestionIndex(0);
                }
              }}>
                {Object.entries(EXPRESS_TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label>
              Langue
              <select value={language} onChange={(event) => {
                setLanguage(event.target.value === "en" ? "en" : "fr");
                setQuestionIndex(0);
              }}>
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>}
          <div className="recap workspace-toolbar">
            <p lang={question.language}>{question.text}</p>
            {!offer && <button type="button" onClick={() => setQuestionIndex((current) => (current + 1) % questions.length)}>
              Autre question
            </button>}
          </div>
          <label className={styles.timerOption}>
            <input type="checkbox" checked={withTimer} onChange={(event) => setWithTimer(event.target.checked)} />
            Chrono de 2 minutes
          </label>
          <div className="row">
            <button type="button" className="primary" onClick={() => start(latestExpressAttempt(question.id))}>
              Commencer
            </button>
            <button type="button" ref={durationTrigger} onClick={() => {
              setLanguage(language);
              setDurationPractice(true);
            }}>
              Même réponse, trois durées
            </button>
            {offerHref ? <Link href={offerHref}>Retour à la préparation</Link> : <Link href="/">Changer de mode</Link>}
          </div>
        </>
      )}
      {stage === "answer" && (
        <form className={styles.flow} onSubmit={(event) => {
          event.preventDefault();
          if (!draft.trim()) return;
          setAttempt({
            id: crypto.randomUUID(),
            question,
            answer: draft.trim(),
            checked: [],
            createdAt: new Date().toISOString(),
          });
        }}>
          <div className="recap workspace-toolbar">
            <h2 lang={question.language}>{question.text}</h2>
            {withTimer && startedAt !== null && <ExpressTimer startedAt={startedAt} durationSeconds={120} />}
          </div>
          <label className={styles.editor}>
            Votre réponse
            <textarea ref={editor} lang={question.language} rows={5} maxLength={5000} value={draft} onChange={(event) => setDraft(event.target.value)} />
          </label>
          <div><button className="primary" disabled={!draft.trim()}>Relire ma réponse</button></div>
        </form>
      )}
      {attempt && (
        <>
          <h2 ref={reviewHeading} tabIndex={-1}>Auto-évaluation</h2>
          <p lang={question.language}>{question.text}</p>
          {!previous && <p className={`recap ${styles.response}`} lang={question.language}>{attempt.answer}</p>}
          <fieldset className={styles.checklist}>
            <legend>Cochez les points que vous retrouvez dans votre réponse</legend>
            {EXPRESS_CRITERIA[type].map(({ id, label }) => (
              <label key={id}>
                <input type="checkbox" checked={attempt.checked.includes(id)} onChange={() => toggleCriterion(id)} />
                {label}
              </label>
            ))}
          </fieldset>
          {previous && <ExpressComparison before={previous} after={attempt} />}
          <div className="row">
            <button type="button" className="primary" disabled={saveStatus === "saved"} onClick={() => save(attempt)}>
              Enregistrer dans ce navigateur
            </button>
            <button type="button" onClick={() => start(attempt)}>Retenter cette question</button>
            {offerHref ? <Link href={offerHref}>Retour à la préparation</Link> : (
              <button type="button" onClick={() => { setAttempt(null); setStartedAt(null); setQuestionIndex((questionIndex + 1) % questions.length); }}>
                Choisir une autre question
              </button>
            )}
          </div>
          {saveStatus === "saved" && <InlineMessage>Tentative enregistrée. Retrouvez-la dans Mes tentatives.</InlineMessage>}
          {saveStatus === "error" && <InlineMessage tone="error">Le navigateur n’a pas pu enregistrer la tentative.</InlineMessage>}
        </>
      )}
    </div>
  );
}
