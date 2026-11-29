"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  getInterview,
  getReport,
  listInterviews,
  type InterviewDetail,
  type InterviewSummary,
  type PracticeReport,
} from "@/shared/api/interviews";

const STATUS_LABELS: Record<string, string> = {
  created: "Créé",
  active: "En cours",
  complete: "Terminé",
};

export default function HistoryPage() {
  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [selected, setSelected] = useState<InterviewDetail | null>(null);
  const [report, setReport] = useState<PracticeReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void listInterviews()
      .then((list) => {
        setInterviews(list);
        const targetId = new URLSearchParams(window.location.search).get("session");
        if (targetId && list.some((item) => item.id === targetId)) {
          void open(targetId);
        }
      })
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Historique indisponible."),
      );
  }, []);

  async function open(id: string) {
    setError("");
    setReport(null);
    try {
      const detail = await getInterview(id);
      setSelected(detail);
      if (detail.status === "complete") {
        setReport(await getReport(id).catch(() => null));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Entretien indisponible.");
    }
  }

  return (
    <div className="container">
      <section className="card">
        <p className="eyebrow">Historique</p>
        <h1>Vos entraînements</h1>
        <p className="intro">
          Seuls vos entretiens apparaissent ici. <Link href="/">Démarrer un nouvel entretien</Link>
        </p>
        {error && (
          <p className="notice" role="status" style={{ marginTop: 16 }}>
            {error}
          </p>
        )}
        {!error && interviews.length === 0 && (
          <p className="muted" style={{ marginTop: 16 }}>
            Aucun entretien pour le moment.
          </p>
        )}
        <ul className="list" style={{ marginTop: 16 }}>
          {interviews.map((interview) => (
            <li key={interview.id}>
              <button onClick={() => void open(interview.id)}>
                <span className="row between">
                  <span>{new Date(interview.created_at).toLocaleString("fr-FR")}</span>
                  <span className="badge">{STATUS_LABELS[interview.status] ?? interview.status}</span>
                </span>
                <span className="muted">
                  {interview.language.toUpperCase()} · {interview.interview_type} · {interview.max_questions}{" "}
                  questions
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {selected && (
        <section className="card">
          <p className="eyebrow">Détail</p>
          <h2>Questions et réponses</h2>
          {selected.status === "active" && selected.current_turn && (
            <p className="notice">
              Cet entretien est en cours.{" "}
              <Link href={`/?resume=${selected.id}`}>Reprendre là où vous l’avez laissé →</Link>
            </p>
          )}
          {report && (
            <div className="stack" style={{ marginBottom: 20 }}>
              <h3>Rapport de pratique</h3>
              <p className="intro">{report.summary}</p>
              <div className="grid-2">
                <div>
                  <span className="stat-label">Points forts</span>
                  <p className="intro">{report.strengths.join(" · ") || "non disponibles"}</p>
                </div>
                <div>
                  <span className="stat-label">À améliorer</span>
                  <p className="intro">{report.improvement_areas.join(" · ") || "non disponibles"}</p>
                </div>
              </div>
              {report.missing_evaluations > 0 && (
                <p className="notice">
                  {report.missing_evaluations} réponse(s) sans évaluation exploitable.
                </p>
              )}
              <p className="privacy-note">{report.limitations.join(" ")}</p>
            </div>
          )}
          <ol className="list">
            {selected.turns.map((turn) => {
              const answer = selected.answers.find((item) => item.question_id === turn.question_id);
              return (
                <li key={turn.question_id}>
                  <span className="badge">{turn.kind}</span>
                  <p style={{ margin: "6px 0 0" }}>{turn.text}</p>
                  {answer && <p className="answer">Réponse : {answer.transcript_confirmed}</p>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
