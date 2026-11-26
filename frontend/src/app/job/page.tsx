"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { JobCard } from "@/features/profile/JobCard";
import {
  activateJobDescription,
  createJobDescription,
  deleteJobDescription,
  listJobDescriptions,
  updateJobDescription,
  type JobDescriptionSummary,
} from "@/shared/api/candidate";

const MAX_DESCRIPTION = 20000;

export default function JobPage() {
  const [jobs, setJobs] = useState<JobDescriptionSummary[]>([]);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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
          created_at: created.created_at,
        },
        ...jobs.map((job) => ({ ...job, is_active: job.is_active && !created.is_active })),
      ]);
      setTitle("");
      setCompany("");
      setDescription("");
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
    const remaining = jobs.filter((job) => job.id !== id);
    setJobs(remaining);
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
    setMessage("Offre mise ? jour.");
  }

  return (
    <div className="container">
      <section className="card">
        <div className="interview-head">
          <div>
            <p className="eyebrow">Poste visé</p>
            <h1>L’offre d’emploi</h1>
            <p className="intro">L’IA utilise cette annonce pour cibler ses questions.</p>
          </div>
          <Link className="button primary" href="/">
            Passer à l’entretien →
          </Link>
        </div>
        {(error || message) && (
          <div className="stack" style={{ marginTop: 16 }}>
            {error && <p className="notice" role="alert">{error}</p>}
            {message && <p className="success-note" role="status">{message}</p>}
          </div>
        )}
      </section>

      <section className="card">
        <div className="section-head">
          <div>
            <p className="eyebrow">Nouvelle offre</p>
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
            rows={10}
            minLength={20}
            maxLength={20000}
            placeholder="Collez ici l’annonce complète…"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <button className="primary">Ajouter la description</button>
        </form>
      </section>

      <section className="card">
        <div className="section-head">
          <div>
            <p className="eyebrow">Historique</p>
            <h2>Offres enregistrées</h2>
          </div>
        </div>
        {jobs.length === 0 ? (
          <p className="muted">Aucune offre enregistrée pour le moment.</p>
        ) : (
          <div className="card-grid">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onActivate={() => activate(job.id)}
                onDelete={() => remove(job.id)}
                onSave={(input) => save(job.id, input)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
