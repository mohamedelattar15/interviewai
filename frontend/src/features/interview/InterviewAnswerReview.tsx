"use client";

import { useEffect, useRef, useState } from "react";

import type { InterviewDetail, InterviewTurn, QuestionFeedback } from "@/shared/api/interviews";

import { AnswerComparison } from "./AnswerComparison";
import styles from "./InterviewAnswerReview.module.css";

const LEVELS = [
  { id: "not_demonstrated", label: "Non démontré" },
  { id: "partially_demonstrated", label: "À renforcer" },
  { id: "solid", label: "Solide" },
  { id: "strong", label: "Très solide" },
];

const CRITERIA: Record<string, string> = {
  technical_correctness: "Justesse technique",
  relevance: "Pertinence",
  completeness: "Réponse complète",
  reasoning: "Raisonnement",
  structure: "Structure",
  situation: "Contexte",
  task: "Responsabilité",
  action: "Actions menées",
  result: "Résultat",
  reflection: "Recul",
  clarity: "Clarté",
  evidence: "Exemples concrets",
};

function criterionLabel(name: string) {
  return Object.hasOwn(CRITERIA, name) ? CRITERIA[name] : name.replaceAll("_", " ");
}

function levelLabel(level: string) {
  return LEVELS.find(({ id }) => id === level)?.label ?? level;
}

export function InterviewAnswerReview({ interview, observations }: {
  interview: InterviewDetail;
  observations: QuestionFeedback[];
}) {
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const feedbackByQuestion = new Map(observations.map((item) => [item.question_id, item]));
  const answered = interview.turns.flatMap((turn) => {
    const answer = interview.answers.find((item) => item.question_id === turn.question_id);
    return answer ? [{ turn, original: answer.transcript_confirmed }] : [];
  });

  if (answered.length === 0) return null;

  return (
    <section className={styles.review} aria-labelledby="answer-review-title">
      <h3 id="answer-review-title">Réviser vos réponses</h3>
      <ul className={styles.questions}>
        {answered.map(({ turn, original }) => (
          <li key={turn.question_id} className="recap">
            <ReviewQuestion
              turn={turn}
              original={original}
              feedback={feedbackByQuestion.get(turn.question_id)}
              active={activeQuestion === turn.question_id}
              onToggle={() => setActiveQuestion((current) => current === turn.question_id ? null : turn.question_id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReviewQuestion({ turn, original, feedback, active, onToggle }: {
  turn: InterviewTurn;
  original: string;
  feedback?: QuestionFeedback;
  active: boolean;
  onToggle: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [comparing, setComparing] = useState(false);
  const [retakeFocus, setRetakeFocus] = useState<{ name: string; prompt: string } | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const comparison = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = `retake-${turn.question_id}`;
  const evidence = feedback?.evidence ?? [];
  const goal = LEVELS
    .map(({ id }) => evidence.find((item) => item.level === id && item.improvement?.trim()))
    .find((item) => item !== undefined);
  const strength = ["strong", "solid"]
    .map((level) => evidence.find((item) => item.level === level && item.evidence?.[0]))
    .find((item) => item !== undefined);
  const focusName = goal ? criterionLabel(goal.name) : "Pertinence";
  const focusPrompt = goal?.improvement?.trim() ?? "Répondez directement à la question et appuyez votre réponse par un exemple.";
  const levels = Object.entries(feedback?.levels ?? {});

  useEffect(() => {
    if (!active) return;
    if (comparing) comparison.current?.focus();
    else editor.current?.focus();
  }, [active, comparing]);

  return (
    <div className={styles.question}>
      <h4 lang={turn.language}>{turn.text}</h4>
      {strength && (
        <p className={styles.note}><strong>Point fort · {criterionLabel(strength.name)}</strong> {strength.evidence[0]}</p>
      )}
      <p className={styles.note}>
        <strong>{goal ? "À améliorer" : "Point à travailler"} · {focusName}</strong> {focusPrompt}
      </p>
      {goal?.evidence?.[0] && (
        <p className={styles.note}><strong>Élément relevé</strong> {goal.evidence[0]}</p>
      )}
      {levels.length > 0 && (
        <>
          <details className={`${styles.criteria} no-print`}>
            <summary>Voir les critères du rapport</summary>
            <dl>
              {levels.map(([name, level]) => {
                const dimension = evidence.find((item) => item.name === name);
                return (
                  <div key={name}>
                    <dt><strong>{criterionLabel(name)}</strong> · {levelLabel(level)}</dt>
                    {dimension?.evidence?.map((item, index) => <dd key={index}>{item}</dd>)}
                    {dimension?.improvement && <dd>{dimension.improvement}</dd>}
                  </div>
                );
              })}
            </dl>
          </details>
          <p className={styles.printLevels}>
            {levels.map(([name, level]) => `${criterionLabel(name)} · ${levelLabel(level)}`).join(" / ")}
          </p>
        </>
      )}
      <div className="no-print">
        <button
          ref={trigger}
          type="button"
          aria-expanded={active}
          aria-controls={panelId}
          onClick={() => {
            if (!active && retakeFocus === null) setRetakeFocus({ name: focusName, prompt: focusPrompt });
            onToggle();
          }}
        >
          {active ? "Fermer la révision" : comparing ? "Voir ma comparaison" : "Retenter cette question"}
        </button>
        <div id={panelId} hidden={!active} className={styles.panel}>
          {active && retakeFocus && (
            <>
              {comparing && <h5 ref={comparison} tabIndex={-1}>Comparer vos réponses · {retakeFocus.name}</h5>}
              <p className={styles.note}><strong>Point à vérifier · {retakeFocus.name}</strong> {retakeFocus.prompt}</p>
              {comparing ? (
                <AnswerComparison original={original} revised={draft.trim()} language={turn.language} />
              ) : (
                <div className={styles.responses}>
                  <div>
                    <strong>Première réponse</strong>
                    <p lang={turn.language}>{original}</p>
                  </div>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (draft.trim()) setComparing(true);
                    }}
                  >
                    <label htmlFor={`${panelId}-draft`}>Nouvelle réponse</label>
                    <textarea
                      ref={editor}
                      id={`${panelId}-draft`}
                      rows={4}
                      maxLength={5000}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                    />
                    <button type="submit" className="primary" disabled={!draft.trim()}>Comparer mes réponses</button>
                  </form>
                </div>
              )}
              {comparing && (
                <>
                  <div className="row">
                    <button type="button" onClick={() => setComparing(false)}>Modifier ma nouvelle réponse</button>
                    <button type="button" onClick={() => { onToggle(); trigger.current?.focus(); }}>Terminer la révision</button>
                  </div>
                </>
              )}
              <p className="item-meta">Le nouvel essai est temporaire et disparaît quand vous quittez ce détail ou rechargez la page.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
