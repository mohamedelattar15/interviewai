"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { ExpressHistory } from "@/features/interview/ExpressHistory";
import { InterviewAnswerReview } from "@/features/interview/InterviewAnswerReview";
import {
  getInterview,
  getReport,
  listInterviews,
  type InterviewDetail,
  type InterviewSummary,
  type PracticeReport,
} from "@/shared/api/interviews";
import { ListLayoutPicker, PageSlice, ViewPicker } from "@/shared/ui/PageViews";
import { useDisplayPreferences } from "@/shared/ui/displayPreferences";
import { InlineMessage } from "@/shared/ui/PageState";

const HISTORY_VIEWS = [
  { id: "list", label: "Entretiens" },
  { id: "progress", label: "Progression" },
  { id: "comparison", label: "Comparaison" },
  { id: "detail", label: "Détail" },
] as const;

const STATUS_LABELS: Record<string, string> = {
  created: "Créé",
  active: "En cours",
  complete: "Terminé",
};

const TYPE_LABELS: Record<string, string> = {
  technical: "Technique",
  hr: "RH",
  behavioral: "Comportemental",
};

export default function HistoryPage() {
  return (
    <Suspense fallback={<p className="container" role="status">Chargement de l’historique…</p>}>
      <HistoryView />
    </Suspense>
  );
}

function HistoryView() {
  const params = useSearchParams();
  return params.get("mode") === "express" ? <ExpressHistory /> : <SimulationHistory />;
}

function SimulationHistory() {
  const { listLayout } = useDisplayPreferences();
  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [selected, setSelected] = useState<InterviewDetail | null>(null);
  const [report, setReport] = useState<PracticeReport | null>(null);
  const [reportPending, setReportPending] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "complete" | "created">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "technical" | "hr" | "behavioral">("all");
  const [langFilter, setLangFilter] = useState<"all" | "fr" | "en">("all");
  const [periodFilter, setPeriodFilter] = useState<"all" | "7" | "30">("all");
  const [search, setSearch] = useState("");
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [compared, setCompared] = useState<{ a: PracticeReport; b: PracticeReport } | null>(null);
  const [progressReports, setProgressReports] = useState<PracticeReport[]>([]);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState<(typeof HISTORY_VIEWS)[number]["id"]>("list");
  const detailRequest = useRef(0);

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
    const request = ++detailRequest.current;
    setError("");
    setReportPending(false);
    try {
      const detail = await getInterview(id);
      if (request !== detailRequest.current) return;
      setReport(null);
      setSelected(detail);
      setView("detail");
      if (detail.status === "complete") {
        setReportPending(true);
        const practiceReport = await getReport(id).catch(() => null);
        if (request === detailRequest.current) {
          setReport(practiceReport);
          setReportPending(false);
        }
      }
    } catch (cause) {
      if (request === detailRequest.current) {
        setError(cause instanceof Error ? cause.message : "Entretien indisponible.");
      }
    }
  }

  async function runComparison() {
    if (!compareA || !compareB || compareA === compareB) return;
    setError("");
    try {
      const [a, b] = await Promise.all([getReport(compareA), getReport(compareB)]);
      setCompared({ a, b });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Comparaison impossible (rapports indisponibles).");
    }
  }

  async function loadProgress() {
    const completed = interviews.filter((i) => i.status === "complete").slice(0, 8);
    if (completed.length === 0) return;
    setLoadingProgress(true);
    setError("");
    try {
      const loaded = await Promise.all(completed.map((item) => getReport(item.id).catch(() => null)));
      setProgressReports(loaded.filter((item): item is PracticeReport => item !== null));
    } finally {
      setLoadingProgress(false);
    }
  }

  const completedInterviews = interviews.filter((i) => i.status === "complete");
  const now = Date.now();
  const filteredInterviews = interviews.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    if (typeFilter !== "all" && item.interview_type !== typeFilter) return false;
    if (langFilter !== "all" && item.language !== langFilter) return false;
    if (periodFilter !== "all") {
      const days = Number(periodFilter);
      if (now - new Date(item.created_at).getTime() > days * 86_400_000) return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const label = `${TYPE_LABELS[item.interview_type] ?? item.interview_type} ${item.language} ${new Date(
        item.created_at,
      ).toLocaleDateString("fr-FR")}`.toLowerCase();
      if (!label.includes(q)) return false;
    }
    return true;
  });

  function countRecurring(items: string[]): { text: string; count: number }[] {
    const counts = new Map<string, { text: string; count: number }>();
    for (const raw of items) {
      const key = raw.trim().toLowerCase();
      if (!key) continue;
      const prev = counts.get(key);
      counts.set(key, prev ? { text: prev.text, count: prev.count + 1 } : { text: raw.trim(), count: 1 });
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  }

  const recurringStrengths = countRecurring(progressReports.flatMap((r) => r.strengths));
  const recurringAreas = countRecurring(progressReports.flatMap((r) => r.improvement_areas));

  return (
    <div className="container compact history-workspace" data-view={view}>
      <header className="workspace-header no-print">
        <div className="workspace-heading">
          <h1>Vos entraînements</h1>
          <div className="section-controls">
            <ViewPicker
              label="Vues de l’historique"
              options={HISTORY_VIEWS.filter(({ id }) =>
                id === "list" || (id === "detail" ? Boolean(selected) : completedInterviews.length >= 2)
              )}
              value={view}
              onChange={setView}
            />
            {view === "list" && <ListLayoutPicker value={listLayout} />}
          </div>
          <div className="row">
            <Link href="/history?mode=express">Tentatives express</Link>
            <Link href="/?mode=simulation">Nouvel entretien</Link>
          </div>
        </div>
        {error && (
          <InlineMessage tone="error">
            {error}
          </InlineMessage>
        )}
      </header>

      <section
        className="card no-print workspace-section history-master"
        aria-label="Liste des entraînements"
        hidden={view !== "list" && view !== "detail"}
      >
        {interviews.length > 0 && (
          <div className="compact-filters">
            <input
              aria-label="Rechercher dans l'historique"
              placeholder="Rechercher par date, type (technique, RH…) ou langue…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <details>
              <summary>Filtres</summary>
              <div className="field-row" style={{ marginTop: 8 }}>
              <select
                aria-label="Filtrer par statut"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
              >
                <option value="all">Tous les statuts</option>
                <option value="active">En cours</option>
                <option value="complete">Terminés</option>
                <option value="created">Créés</option>
              </select>
              <select
                aria-label="Filtrer par type"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value as typeof typeFilter)}
              >
                <option value="all">Tous les types</option>
                <option value="technical">Technique</option>
                <option value="hr">RH</option>
                <option value="behavioral">Comportemental</option>
              </select>
              <select
                aria-label="Filtrer par langue"
                value={langFilter}
                onChange={(event) => setLangFilter(event.target.value as typeof langFilter)}
              >
                <option value="all">Toutes les langues</option>
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
              <select
                aria-label="Filtrer par période"
                value={periodFilter}
                onChange={(event) => setPeriodFilter(event.target.value as typeof periodFilter)}
              >
                <option value="all">Toute période</option>
                <option value="7">7 derniers jours</option>
                <option value="30">30 derniers jours</option>
              </select>
              </div>
            </details>
          </div>
        )}

        {!error && filteredInterviews.length === 0 && (
          <InlineMessage>
            Aucun entretien ne correspond à ces critères.
          </InlineMessage>
        )}
        <PageSlice key={JSON.stringify([search, statusFilter, typeFilter, langFilter, periodFilter])}
          items={filteredInterviews} size={4} label="Pages de l’historique">{(visible) => (
        <ul className="list history-list" data-list-layout={listLayout}>
          {visible.map((interview) => (
            <li key={interview.id}>
              <div className="row between">
                <button
                  type="button"
                  aria-current={view === "detail" && selected?.id === interview.id ? "true" : undefined}
                  onClick={() => void open(interview.id)}
                >
                  <span className="row between">
                    <span>{new Date(interview.created_at).toLocaleString("fr-FR")}</span>
                    <span className="badge">{STATUS_LABELS[interview.status] ?? interview.status}</span>
                  </span>
                  <span className="muted">
                    {interview.language.toUpperCase()} ·{" "}
                    {TYPE_LABELS[interview.interview_type] ?? interview.interview_type} · {interview.max_questions}{" "}
                    questions
                  </span>
                </button>
                {interview.status === "active" && (
                  <Link className="icon-button" href={`/?resume=${interview.id}`}>
                    Reprendre →
                  </Link>
                )}
                {interview.status === "complete" && (
                  <button type="button" className="icon-button" onClick={() => void open(interview.id)}>
                    Rapport
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        )}</PageSlice>
      </section>

      {view === "progress" && (
        <section className="card no-print">
          <div className="row between">
            <div>
              <h2>Progression</h2>
            </div>
            <button type="button" disabled={loadingProgress} onClick={() => void loadProgress()}>
              {loadingProgress ? "Analyse…" : progressReports.length ? "Actualiser" : "Afficher la synthèse"}
            </button>
          </div>
          <p className="muted">
            Synthèse basée uniquement sur les rapports enregistrés (sans score chiffré).
          </p>
          {progressReports.length > 0 && <div className="grid-2" style={{ marginTop: 12 }}>
            <div>
              <span className="stat-label">Points forts fréquents</span>
              <ul className="list" style={{ marginTop: 8 }}>
                {recurringStrengths.map((item) => (
                  <li key={item.text}>
                    {item.text} <span className="badge">{item.count}×</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <span className="stat-label">Axes à travailler en priorité</span>
              <ul className="list" style={{ marginTop: 8 }}>
                {recurringAreas.map((item) => (
                  <li key={item.text}>
                    {item.text} <span className="badge">{item.count}×</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>}
        </section>
      )}

      {view === "comparison" && (
        <section className="card no-print">
          <p className="eyebrow">Comparaison</p>
          <h2>Comparer deux entretiens terminés</h2>
          <div className="grid-2" style={{ marginTop: 12 }}>
            <select aria-label="Entretien A" value={compareA} onChange={(e) => setCompareA(e.target.value)}>
              <option value="">Choisir l’entretien A…</option>
              {completedInterviews.map((i) => (
                <option key={i.id} value={i.id}>
                  {new Date(i.created_at).toLocaleString("fr-FR")} ({TYPE_LABELS[i.interview_type]})
                </option>
              ))}
            </select>
            <select aria-label="Entretien B" value={compareB} onChange={(e) => setCompareB(e.target.value)}>
              <option value="">Choisir l’entretien B…</option>
              {completedInterviews.map((i) => (
                <option key={i.id} value={i.id}>
                  {new Date(i.created_at).toLocaleString("fr-FR")} ({TYPE_LABELS[i.interview_type]})
                </option>
              ))}
            </select>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="primary"
              disabled={!compareA || !compareB || compareA === compareB}
              onClick={() => void runComparison()}
            >
              Comparer
            </button>
          </div>
          {compared && (
            <div className="grid-2" style={{ marginTop: 16 }}>
              {[compared.a, compared.b].map((rep, idx) => (
                <div className="consent-box" key={rep.session_id}>
                  <strong>Entretien {idx === 0 ? "A" : "B"}</strong>
                  <p className="intro">{rep.summary}</p>
                  <p className="item-meta">
                    <strong>Points forts :</strong> {rep.strengths.join(" · ") || "—"}
                  </p>
                  <p className="item-meta">
                    <strong>À améliorer :</strong> {rep.improvement_areas.join(" · ") || "—"}
                  </p>
                  {rep.per_question.length > 0 && (
                    <p className="item-meta">
                      <strong>Niveaux :</strong>{" "}
                      {rep.per_question
                        .map((q) => Object.entries(q.levels).map(([k, v]) => `${k}: ${v}`).join(", "))
                        .filter(Boolean)
                        .join(" | ")}
                    </p>
                  )}
                  {rep.missing_evaluations > 0 && (
                    <p className="notice">{rep.missing_evaluations} réponse(s) sans évaluation.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {selected && view === "detail" && (
        <section className="card workspace-section history-detail">
          <div className="row between">
            <h2>Questions et réponses</h2>
            {report && (
              <button type="button" className="no-print" onClick={() => window.print()}>
                Exporter le rapport (PDF)
              </button>
            )}
          </div>
          {selected.status === "active" && selected.current_turn && (
            <p className="notice no-print">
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
              {report.practice_suggestions.length > 0 && (
                <div className="consent-box">
                  <strong>Recommandations d’entraînement</strong>
                  <p className="intro">{report.practice_suggestions.join(" · ")}</p>
                </div>
              )}
              {report.missing_evaluations > 0 && (
                <p className="notice">
                  {report.missing_evaluations} réponse(s) sans évaluation exploitable (à retravailler).
                </p>
              )}
              <p className="privacy-note">{report.limitations.join(" ")}</p>
            </div>
          )}
          {selected.status === "complete" && (
            <>
              {reportPending && <InlineMessage>Chargement du rapport…</InlineMessage>}
              {!reportPending && !report && (
                <div className="row no-print">
                  <InlineMessage>Rapport indisponible pour le moment.</InlineMessage>
                  <button type="button" onClick={() => void open(selected.id)}>Recharger le rapport</button>
                </div>
              )}
              <InterviewAnswerReview key={selected.id} interview={selected} observations={report?.per_question ?? []} />
            </>
          )}
          <details className="recap history-transcripts">
          <summary>Transcriptions ({selected.answers.length})</summary>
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
          </details>
        </section>
      )}
    </div>
  );
}
