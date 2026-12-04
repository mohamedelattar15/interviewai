"use client";

import { useEffect, useRef, useState } from "react";

import type { ExpressQuestion } from "./expressQuestions";
import { ExpressTimer } from "./ExpressTimer";
import styles from "./ExpressPractice.module.css";

const DURATIONS = [90, 30, 10] as const;
const KEY_POINTS = [
  { id: "problem", label: "Le problème ou le contexte" },
  { id: "role", label: "Mon rôle ou mon action" },
  { id: "result", label: "Le résultat ou la leçon tirée" },
] as const;

type Point = (typeof KEY_POINTS)[number]["id"];
type Version = { duration: (typeof DURATIONS)[number]; answer: string; kept: Point[] };

export function DurationPractice({ question, onExit }: { question: ExpressQuestion; onExit: () => void }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [kept, setKept] = useState<Point[]>([]);
  const editor = useRef<HTMLTextAreaElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const duration = DURATIONS.at(versions.length);
  const stage = duration === undefined ? "comparison" : startedAt === null ? "ready" : "answer";

  useEffect(() => {
    if (stage === "answer") editor.current?.focus();
    else stepHeading.current?.focus();
  }, [stage]);

  function keepVersion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answer = draft.trim();
    if (duration === undefined || !answer) return;
    setVersions([...versions, { duration, answer, kept }]);
    setDraft("");
    setKept([]);
    setStartedAt(null);
  }

  return (
    <section className={styles.flow} aria-labelledby="duration-practice-title">
      <header className="workspace-toolbar">
        <h1 id="duration-practice-title">Même réponse, trois durées</h1>
        <button type="button" onClick={onExit}>Retour au mode express</button>
      </header>
      <div className="recap workspace-toolbar">
        <p lang={question.language}>{question.text}</p>
        {duration !== undefined && startedAt !== null && (
          <ExpressTimer startedAt={startedAt} durationSeconds={duration} />
        )}
      </div>

      {duration !== undefined ? (
        <>
          <h2 ref={stepHeading} tabIndex={-1}>Version de {duration} secondes</h2>
          {startedAt === null ? (
            <>
              <p className="muted">
                {versions.length === 0
                  ? "Racontez le problème, votre rôle et le résultat. Répondez à l’écrit ou parlez à voix haute, puis notez ce que vous avez dit."
                  : "Reprenez la même question en gardant ce que votre interlocuteur doit absolument comprendre."}
              </p>
              <div>
                <button type="button" className="primary" onClick={() => setStartedAt(Date.now())}>
                  Démarrer les {duration} secondes
                </button>
              </div>
            </>
          ) : (
            <form className={styles.flow} onSubmit={keepVersion}>
              <label className={styles.editor}>
                Votre réponse ou vos mots clés
                <textarea
                  ref={editor}
                  lang={question.language}
                  rows={4}
                  maxLength={5000}
                  aria-describedby="duration-answer-hint"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
              </label>
              <p className="item-meta" id="duration-answer-hint">Le chrono donne un repère. Vous pouvez noter votre réponse après son expiration.</p>
              <fieldset className={styles.checklist}>
                <legend>Ce que vous avez gardé dans cette version</legend>
                {KEY_POINTS.map(({ id, label }) => (
                  <label key={id}>
                    <input type="checkbox" checked={kept.includes(id)} onChange={(event) => {
                      const checked = event.target.checked;
                      setKept((current) => checked ? [...current, id] : current.filter((point) => point !== id));
                    }} />
                    {label}
                  </label>
                ))}
              </fieldset>
              <div><button type="submit" className="primary" disabled={!draft.trim()}>Garder cette version</button></div>
            </form>
          )}
        </>
      ) : (
        <>
          <h2 ref={stepHeading} tabIndex={-1}>Vos trois versions</h2>
          <div className={styles.versions}>
            {versions.map((version) => (
              <section key={version.duration} className="recap">
                <h3>{version.duration} secondes</h3>
                <p className={styles.response} lang={question.language}>{version.answer}</p>
              </section>
            ))}
          </div>
          <table className={styles.criteriaTable}>
            <caption>Éléments que vous avez signalés dans chaque version</caption>
            <thead>
              <tr>
                <th scope="col">Élément</th>
                {versions.map(({ duration: value }) => <th key={value} scope="col">{value} s</th>)}
              </tr>
            </thead>
            <tbody>
              {KEY_POINTS.map(({ id, label }) => (
                <tr key={id}>
                  <th scope="row">{label}</th>
                  {versions.map((version) => (
                    <td key={version.duration}>{version.kept.includes(id) ? "Oui" : "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="item-meta">Les versions restent ici jusqu’à la fermeture de l’exercice.</p>
          <div><button type="button" onClick={() => setVersions([])}>Recommencer la série</button></div>
        </>
      )}
    </section>
  );
}
