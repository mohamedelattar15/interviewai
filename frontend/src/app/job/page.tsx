"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { JobCard } from "@/features/profile/JobCard";
import {
  activateJobDescription,
  analyzeJobDescription,
  compareJobDescription,
  createJobDescription,
  deleteJobDescription,
  listJobDescriptions,
  toggleJobFavorite,
  updateJobDescription,
  type JobDescriptionSummary,
  type OfferComparison,
} from "@/shared/api/candidate";
import { ListLayoutPicker, PageSlice, ViewPicker } from "@/shared/ui/PageViews";
import { useDisplayPreferences } from "@/shared/ui/displayPreferences";
import { InlineMessage } from "@/shared/ui/PageState";

const VIEWS = [
  { id: "saved", label: "Offres enregistrées" },
  { id: "new", label: "Ajouter une offre" },
  { id: "comparison", label: "Comparaison" },
] as const;

const MAX_DESCRIPTION = 20000;

export default function JobPage() {
  const { listLayout } = useDisplayPreferences();
  const [jobs, setJobs] = useState<JobDescriptionSummary[]>([]);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "favorites" | "analyzed">("all");
  const [comparison, setComparison] = useState<{ jobTitle: string; data: OfferComparison } | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("saved");

  useEffect(() => {
    void listJobDescriptions()
      .then(setJobs)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Chargement impossible."),
      );
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const created = await createJobDescription({
        title: title.trim(),
        company: company.trim() || null,
        description_text: description.trim(),
      });
      setJobs([
        {
          id: created.id,
          title: created.title,
          company: created.company,
          description_text: created.description_text,
          is_active: created.is_active,
          is_favorite: created.is_favorite,
          analysis: created.analysis,
          created_at: created.created_at,
        },
        ...jobs.map((job) => ({ ...job, is_active: job.is_active && !created.is_active })),
      ]);
      setTitle("");
      setCompany("");
      setDescription("");
      setView("saved");
      setMessage("Offre enregistrée. L’entretien utilisera la plus récente.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    }
  }

  async function activate(id: string) {
    const activated = await activateJobDescription(id);
    setJobs(jobs.map((job) => ({ ...job, is_active: job.id === activated.id })));
  }

  async function remove(id: string) {
    await deleteJobDescription(id);
    setJobs(await listJobDescriptions());
  }

  async function toggleFavorite(id: string) {
    const updated = await toggleJobFavorite(id);
    setJobs(jobs.map((job) => (job.id === id ? { ...job, is_favorite: updated.is_favorite } : job)));
  }

  async function analyze(id: string) {
    setError("");
    try {
      const updated = await analyzeJobDescription(id);
      setJobs(jobs.map((job) => (job.id === id ? { ...job, analysis: updated.analysis } : job)));
      setMessage("Analyse de l’offre terminée.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analyse impossible.");
    }
  }

  async function compare(job: JobDescriptionSummary) {
    setError("");
    try {
      const data = await compareJobDescription(job.id);
      setComparison({ jobTitle: job.title, data });
      setView("comparison");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Comparaison impossible.");
    }
  }

  async function save(
    id: string,
    input: { title: string; company: string | null; description_text: string },
  ) {
    const updated = await updateJobDescription(id, input);
    setJobs(
      jobs.map((job) =>
        job.id === id
          ? {
              ...job,
              title: updated.title,
              company: updated.company,
              description_text: updated.description_text,
            }
          : job,
      ),
    );
    setMessage("Offre mise à jour.");
  }

  const activeJob = jobs.find((job) => job.is_active) ?? null;
  const query = search.trim().toLowerCase();
  const filteredJobs = jobs.filter((job) => {
    if (filterMode === "favorites" && !job.is_favorite) return false;
    if (filterMode === "analyzed" && !job.analysis) return false;
    if (!query) return true;
    return (
      job.title.toLowerCase().includes(query) ||
      (job.company ?? "").toLowerCase().includes(query) ||
      job.description_text.toLowerCase().includes(query)
    );
  });

  return (
    <div className="container compact">
      <section className="card">
        <div className="page-title">
          <div>
            <h1>L’offre d’emploi</h1>
          </div>
          <Link className="button primary" href="/">
            Passer à l’entretien →
          </Link>
        </div>
        <div className="section-controls">
          <ViewPicker
            label="Sections des offres"
            options={comparison ? VIEWS : VIEWS.slice(0, 2)}
            value={view}
            onChange={setView}
          />
          {view === "saved" && <ListLayoutPicker value={listLayout} />}
        </div>
        {(error || message) && (
          <div className="stack" style={{ marginTop: 16 }}>
            {error && <InlineMessage tone="error">{error}</InlineMessage>}
            {message && <InlineMessage tone="success">{message}</InlineMessage>}
          </div>
        )}
      </section>

      <section className="card" hidden={view !== "new"}>
        <div className="section-head">
          <div>
            <h2>Coller l’annonce</h2>
          </div>
        </div>
        <form className="form" onSubmit={submit}>
          <div className="field-row">
            <div>
              <label htmlFor="title">Intitulé du poste</label>
              <div className="field-frame">
                <input
                  id="title"
                  required
                  maxLength={180}
                  placeholder="Développeur Full-Stack"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
            </div>
            <div>
              <label htmlFor="company">Entreprise</label>
              <div className="field-frame">
                <input
                  id="company"
                  maxLength={180}
                  placeholder="Facultatif"
                  value={company}
                  onChange={(event) => setCompany(event.target.value)}
                />
              </div>
            </div>
          </div>
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            required
            rows={5}
            minLength={20}
            maxLength={20000}
            placeholder="Collez ici l’annonce complète…"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <button className="primary">Ajouter la description</button>
        </form>
      </section>

      <section className="card" hidden={view === "new"}>
        {view === "saved" && <div className="section-head">
          <div>
            <h2>Offres enregistrées</h2>
          </div>
          {activeJob && (
            <div className="row">
              <button type="button" onClick={() => void compare(activeJob)}>
                Comparer l’offre active ({activeJob.title})
              </button>
            </div>
          )}
        </div>}

        {comparison && view === "comparison" && (
          <div className="stack">
            <div className="row between">
              <strong>Comparaison &amp; Préparation — {comparison.jobTitle}</strong>
              <button type="button" className="icon-button" onClick={() => setView("saved")}>
                Retour aux offres
              </button>
            </div>
            {comparison.data.preparation_summary && (
              <p className="intro">{comparison.data.preparation_summary}</p>
            )}
            <div className="grid-2">
              <div>
                <strong>Compétences présentes</strong>
                <p className="item-meta">
                  {comparison.data.matched_skills.map((s) => s.skill).join(", ") || "Aucune détectée"}
                </p>
              </div>
              <div>
                <strong>Compétences manquantes</strong>
                <p className="item-meta">
                  {comparison.data.missing_skills.map((s) => s.skill).join(", ") || "Aucune manquante"}
                </p>
              </div>
            </div>
            {comparison.data.relevant_experiences.length > 0 && (
              <p className="item-meta">
                <strong>Expériences pertinentes :</strong> {comparison.data.relevant_experiences.join(" · ")}
              </p>
            )}
            {comparison.data.improvement_areas.length > 0 && (
              <p className="item-meta">
                <strong>Pistes d’amélioration :</strong> {comparison.data.improvement_areas.join(" · ")}
              </p>
            )}
            {(comparison.data.technical_topics.length > 0 || comparison.data.behavioral_topics.length > 0) && (
              <div className="grid-2">
                <div>
                  <strong>Sujets techniques à préparer</strong>
                  <p className="item-meta">{comparison.data.technical_topics.join(" · ") || "—"}</p>
                </div>
                <div>
                  <strong>Sujets comportementaux</strong>
                  <p className="item-meta">{comparison.data.behavioral_topics.join(" · ") || "—"}</p>
                </div>
              </div>
            )}
          </div>
        )}

        <div hidden={view !== "saved"}>
        {jobs.length > 0 && (
          <div className="field-row" style={{ marginBottom: 14 }}>
            <input
              aria-label="Rechercher une offre"
              placeholder="Rechercher par titre, entreprise ou mot-clé…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              aria-label="Filtrer les offres"
              value={filterMode}
              onChange={(event) => setFilterMode(event.target.value as typeof filterMode)}
            >
              <option value="all">Toutes les offres ({jobs.length})</option>
              <option value="favorites">Favoris uniquement</option>
              <option value="analyzed">Offres analysées</option>
            </select>
          </div>
        )}

        {filteredJobs.length === 0 ? (
          <p className="muted">{jobs.length ? "Aucune offre ne correspond à ce filtre." : "Aucune offre enregistrée."}</p>
        ) : (
          <PageSlice key={`${query}:${filterMode}`} items={filteredJobs} size={3} label="Pages des offres">{(visible) => (
          <div className="card-grid" data-list-layout={listLayout}>
            {visible.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onActivate={() => activate(job.id)}
                onDelete={() => remove(job.id)}
                onSave={(input) => save(job.id, input)}
                onToggleFavorite={() => toggleFavorite(job.id)}
                onAnalyze={() => analyze(job.id)}
                onCompare={() => compare(job)}
              />
            ))}
          </div>
          )}</PageSlice>
        )}
        </div>
      </section>
    </div>
  );
}
