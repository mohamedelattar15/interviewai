"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  createJobDescription,
  listJobDescriptions,
  type JobDescriptionSummary,
} from "@/shared/api/candidate";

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
        { id: created.id, title: created.title, company: created.company, created_at: created.created_at },
        ...jobs,
      ]);
      setTitle("");
      setCompany("");
      setDescription("");
      setMessage("Offre enregistrée. L’entretien utilisera la plus récente.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    }
  }

  return (
    <div className="container narrow-wide">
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
              <input
                id="title"
                required
                maxLength={180}
                placeholder="Développeur Full-Stack"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="company">Entreprise</label>
              <input
                id="company"
                maxLength={180}
                placeholder="Facultatif"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              />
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
          <ul className="list">
            {jobs.map((job) => (
              <li key={job.id}>
                <div className="row between">
                  <strong>{job.title}</strong>
                  <span className="item-meta">{new Date(job.created_at).toLocaleDateString("fr-FR")}</span>
                </div>
                {job.company && <span className="item-meta">{job.company}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
