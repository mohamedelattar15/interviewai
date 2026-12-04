"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { JobCard } from "@/features/profile/JobCard";
import { JobPreparation } from "@/features/profile/JobPreparation";
import {
  activateJobDescription,
  analyzeJobDescription,
  compareJobDescription,
  createJobDescription,
  deleteJobDescription,
  importJobDescription,
  listJobDescriptions,
  toggleJobFavorite,
  updateJobDescription,
  type JobDescriptionInput,
  type JobDescriptionSummary,
  type JobImportPreview,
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
  return (
    <Suspense fallback={<p className="container" role="status">Chargement des offres…</p>}>
      <JobWorkspace />
    </Suspense>
  );
}

function JobWorkspace() {
  const prepareId = useSearchParams().get("prepare");
  const { listLayout } = useDisplayPreferences();
  const [jobs, setJobs] = useState<JobDescriptionSummary[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<JobImportPreview | null>(null);
  const importInFlight = useRef(false);
  const sourceInput = useRef<HTMLInputElement>(null);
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
      )
      .finally(() => setJobsLoading(false));
  }, []);

  async function fetchPreview() {
    const url = sourceUrl.trim();
    if (!url || importInFlight.current || sourceInput.current?.reportValidity() === false) return;
    importInFlight.current = true;
    setImporting(true);
    setPreview(null);
    setError("");
    setMessage("");
    try {
      const page = await importJobDescription(url);
      setPreview(page);
      setTitle((current) => current.trim() ? current : page.title);
      setDescription((current) => current.trim() ? current : page.description_text);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Récupération de l’offre impossible.");
    } finally {
      importInFlight.current = false;
      setImporting(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (importInFlight.current) return;
    setError("");
    setMessage("");
    try {
      const created = await createJobDescription({
        title: title.trim(),
        company: company.trim() || null,
        description_text: description.trim(),
        source_url: sourceUrl.trim() || null,
      });
      setJobs((current) => [
        created,
        ...current.map((job) => ({ ...job, is_active: job.is_active && !created.is_active })),
      ]);
      setTitle("");
      setCompany("");
      setDescription("");
      setSourceUrl("");
      setPreview(null);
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
    input: JobDescriptionInput,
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
              source_url: updated.source_url,
            }
          : job,
      ),
    );
    setMessage("Offre mise à jour.");
  }

  if (prepareId) {
    const job = jobs.find(({ id }) => id === prepareId);
    if (job) return <JobPreparation key={job.id} job={job} />;

    return (
      <div className="container compact">
        <header className="workspace-heading">
          <h1>Préparer cette offre</h1>
          <Link href="/job">Retour aux offres</Link>
        </header>
        <section className="card">
          {jobsLoading ? <InlineMessage>Chargement de l’offre…</InlineMessage> : (
            <InlineMessage tone="error">{error || "Cette offre est introuvable."}</InlineMessage>
          )}
        </section>
      </div>
    );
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
      <header className="workspace-header">
        <div className="workspace-heading">
          <h1>L’offre d’emploi</h1>
          <div className="section-controls">
            <ViewPicker
              label="Sections des offres"
              options={comparison ? VIEWS : VIEWS.slice(0, 2)}
              value={view}
              onChange={setView}
            />
            {view === "saved" && <ListLayoutPicker value={listLayout} />}
          </div>
          <Link className="button primary" href="/?mode=simulation">
            Passer à l’entretien →
          </Link>
        </div>
        {(error || message) && (
          <div className="stack">
            {error && <InlineMessage tone="error">{error}</InlineMessage>}
            {message && <InlineMessage tone="success">{message}</InlineMessage>}
          </div>
        )}
      </header>

      <section className="card" hidden={view !== "new"}>
        <div className="section-head">
          <div>
            <h2>Ajouter une annonce</h2>
          </div>
        </div>
        <form className="form" onSubmit={submit}>
          <div className="field-row">
            <label htmlFor="job-source-url">
              Lien de l’annonce
              <input
                id="job-source-url"
                ref={sourceInput}
                type="url"
                maxLength={8192}
                placeholder="https://… (facultatif)"
                value={sourceUrl}
                disabled={importing}
                onChange={(event) => {
                  setSourceUrl(event.target.value);
                  setPreview(null);
                }}
              />
            </label>
            <div>
              <button type="button" disabled={importing || !sourceUrl.trim()} onClick={() => void fetchPreview()}>
                {importing ? "Récupération…" : "Récupérer avec DeepSeek"}
              </button>
            </div>
          </div>
          <p className="item-meta">Une récupération réussie est facturée par DeepSeek. Pour LinkedIn, conservez le lien et collez la description.</p>
          {preview && (
            <InlineMessage>
              {preview.truncated
                ? "La page a été limitée à 20 000 caractères. Vérifiez le texte avant d’enregistrer."
                : "Page récupérée. Vérifiez le titre et la description avant d’enregistrer."}
            </InlineMessage>
          )}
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
          {preview && description !== preview.description_text && (
            <details className="recap">
              <summary>Voir la description récupérée</summary>
              <textarea aria-label="Description récupérée" rows={5} value={preview.description_text} readOnly />
              <button type="button" onClick={() => setDescription(preview.description_text)}>Utiliser cette description</button>
            </details>
          )}
          <button className="primary" disabled={importing}>Enregistrer l’offre</button>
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
