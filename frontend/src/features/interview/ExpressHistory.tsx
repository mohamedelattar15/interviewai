"use client";

import Link from "next/link";
import { useState } from "react";

import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { InlineMessage } from "@/shared/ui/PageState";

import { ExpressComparison } from "./ExpressComparison";
import { removeExpressAttempt, useExpressAttempts, type ExpressAttempt } from "./expressAttempts";
import { EXPRESS_CRITERIA, EXPRESS_TYPES, findExpressQuestion } from "./expressQuestions";
import styles from "./ExpressPractice.module.css";

function attemptDate(attempt: ExpressAttempt) {
  return new Date(attempt.createdAt).toLocaleString("fr-FR");
}

export function ExpressHistory() {
  const attempts = useExpressAttempts();
  const [questionId, setQuestionId] = useState("");
  const byQuestion = new Map<string, ExpressAttempt[]>();
  for (const attempt of attempts) {
    const group = byQuestion.get(attempt.question.id) ?? [];
    if (group.length === 0) byQuestion.set(attempt.question.id, group);
    group.push(attempt);
  }
  const groups = Array.from(byQuestion.values());
  const selected = byQuestion.get(questionId) ?? groups[0];

  return (
    <div className="container compact">
      <header className="workspace-heading">
        <h1>Tentatives express</h1>
        <Link href="/history">Simulations</Link>
        <Link className="button primary" href="/?mode=express">Nouvel entraînement express</Link>
      </header>
      <section className={`card ${styles.flow}`}>
        <p className="muted">Les tentatives enregistrées sont disponibles dans ce navigateur.</p>
        {selected ? (
          <>
            <label className={styles.editor}>
              Question travaillée
              <select value={selected[0].question.id} onChange={(event) => setQuestionId(event.target.value)}>
                {groups.map(([{ question }]) => (
                  <option key={question.id} value={question.id} lang={question.language}>{question.text}</option>
                ))}
              </select>
            </label>
            <SavedAttempts key={selected[0].question.id} attempts={selected} />
          </>
        ) : (
          <InlineMessage>Aucune tentative express enregistrée.</InlineMessage>
        )}
      </section>
    </div>
  );
}

function SavedAttempts({ attempts }: { attempts: ExpressAttempt[] }) {
  const [referenceId, setReferenceId] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ExpressAttempt | null>(null);
  const [error, setError] = useState("");
  const [latest, ...earlier] = attempts;
  const previous = earlier.find(({ id }) => id === referenceId) ?? earlier[0];
  const { question } = latest;
  const retryHref = findExpressQuestion(question.id)
    ? { pathname: "/", query: { mode: "express", question: question.id } }
    : "/?mode=express";

  function deleteAttempt(attempt: ExpressAttempt) {
    try {
      removeExpressAttempt(attempt.id);
      setError("");
      setPendingDelete(null);
    } catch {
      setError("Le navigateur n’a pas pu supprimer la tentative.");
      setPendingDelete(null);
    }
  }

  return (
    <>
      <div className="workspace-toolbar">
        <h2>Dernière tentative</h2>
        <span className="item-meta">{attemptDate(latest)} · {EXPRESS_TYPES[question.type]} · {question.language.toUpperCase()}</span>
      </div>
      {previous ? (
        <>
          <label className="view-select">
            <span>Comparer avec la tentative du</span>
            <select value={previous.id} onChange={(event) => setReferenceId(event.target.value)}>
              {earlier.map((item, index) => (
                <option key={item.id} value={item.id}>{attemptDate(item)} · Essai {attempts.length - index - 1}</option>
              ))}
            </select>
          </label>
          <ExpressComparison before={previous} after={latest} />
        </>
      ) : (
        <>
          <p className={`recap ${styles.response}`} lang={question.language}>{latest.answer}</p>
          <ul className="list" aria-label="Auto-évaluation enregistrée">
            {EXPRESS_CRITERIA[question.type].map(({ id, label }) => (
              <li key={id}>{label} <span className="badge">{latest.checked.includes(id) ? "Coché" : "Non coché"}</span></li>
            ))}
          </ul>
        </>
      )}
      <div className="row">
        <Link className="button primary" href={retryHref}>{typeof retryHref === "string" ? "Nouvel entraînement" : "Retenter cette question"}</Link>
        <button type="button" onClick={() => setPendingDelete(latest)}>Supprimer la dernière tentative</button>
        {previous && <button type="button" onClick={() => setPendingDelete(previous)}>Supprimer la tentative de référence</button>}
      </div>
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {pendingDelete && (
        <ConfirmDialog
          title="Supprimer cette tentative express ?"
          description={`La tentative du ${attemptDate(pendingDelete)} sera retirée de ce navigateur.`}
          confirmLabel="Supprimer la tentative"
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => deleteAttempt(pendingDelete)}
        />
      )}
    </>
  );
}
