"use client";

import { useState } from "react";

import type { JobDescriptionSummary } from "@/shared/api/candidate";

export function JobCard({
  job,
  onActivate,
  onDelete,
  onSave,
  onToggleFavorite,
  onAnalyze,
  onCompare,
}: {
  job: JobDescriptionSummary;
  onActivate: () => Promise<void>;
  onDelete: () => Promise<void>;
  onSave: (input: {
    title: string;
    company: string | null;
    description_text: string;
  }) => Promise<void>;
  onToggleFavorite: () => Promise<void>;
  onAnalyze: () => Promise<void>;
  onCompare: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(job.title);
  const [company, setCompany] = useState(job.company ?? "");
  const [description, setDescription] = useState(job.description_text ?? "");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`job-card${job.is_active ? " active" : ""}`}>
      <div className="job-card-head">
        <div>
          <p className="item-title">
            {job.is_favorite ? "★ " : ""}
            {job.title}
          </p>
          <p className="item-meta">
            {job.company ? `${job.company} · ` : ""}
            {new Date(job.created_at).toLocaleDateString("fr-FR")}
          </p>
        </div>
        <div className="row">
          {job.is_active && <span className="badge">Active (entretien)</span>}
          <button
            type="button"
            className="icon-button"
            disabled={busy}
            aria-label={job.is_favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            onClick={() => void run(onToggleFavorite)}
          >
            {job.is_favorite ? "★ Favori" : "☆ Favori"}
          </button>
        </div>
      </div>

      {editing ? (
        <div className="form">
          <input
            aria-label="Intitulé"
            maxLength={180}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <input
            aria-label="Entreprise"
            maxLength={180}
            value={company}
            onChange={(event) => setCompany(event.target.value)}
          />
          <textarea
            aria-label="Description"
            rows={8}
            maxLength={20000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <div className="row">
            <button
              className="primary"
              type="button"
              disabled={busy || !title.trim()}
              onClick={() =>
                void run(async () => {
                  await onSave({
                    title: title.trim(),
                    company: company.trim() || null,
                    description_text: description.trim(),
                  });
                  setEditing(false);
                })
              }
            >
              Enregistrer
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <>
          {open && <p className="job-preview">{job.description_text}</p>}
          {showAnalysis && job.analysis && (
            <div className="consent-box" style={{ marginTop: 10 }}>
              <strong>Analyse de l’offre</strong>
              {job.analysis.required_skills.length > 0 && (
                <p className="item-meta">
                  <strong>Compétences requises :</strong> {job.analysis.required_skills.join(", ")}
                </p>
              )}
              {job.analysis.preferred_skills.length > 0 && (
                <p className="item-meta">
                  <strong>Compétences souhaitées :</strong> {job.analysis.preferred_skills.join(", ")}
                </p>
              )}
              {job.analysis.responsibilities.length > 0 && (
                <p className="item-meta">
                  <strong>Responsabilités :</strong> {job.analysis.responsibilities.join(" · ")}
                </p>
              )}
              {job.analysis.required_experience && (
                <p className="item-meta">
                  <strong>Expérience :</strong> {job.analysis.required_experience}
                </p>
              )}
              {job.analysis.education && (
                <p className="item-meta">
                  <strong>Formation :</strong> {job.analysis.education}
                </p>
              )}
              {job.analysis.keywords.length > 0 && (
                <p className="item-meta">
                  <strong>Mots-clés :</strong> {job.analysis.keywords.join(", ")}
                </p>
              )}
            </div>
          )}
          <div className="row">
            <button type="button" className="icon-button" onClick={() => setOpen(!open)}>
              {open ? "Masquer" : "Aperçu"}
            </button>
            <button
              type="button"
              className="icon-button"
              disabled={busy}
              onClick={() => {
                if (job.analysis) {
                  setShowAnalysis(!showAnalysis);
                  return;
                }
                void run(async () => {
                  await onAnalyze();
                  setShowAnalysis(true);
                });
              }}
            >
              {job.analysis ? (showAnalysis ? "Masquer analyse" : "Voir analyse") : "Analyser (IA)"}
            </button>
            <button type="button" className="icon-button" disabled={busy} onClick={() => void run(onCompare)}>
              Comparer au profil
            </button>
            <button type="button" className="icon-button" onClick={() => setEditing(true)}>
              Modifier
            </button>
            {!job.is_active && (
              <button type="button" className="icon-button" disabled={busy} onClick={() => void run(onActivate)}>
                Utiliser
              </button>
            )}
            <button type="button" className="icon-button" disabled={busy} onClick={() => void run(onDelete)}>
              Supprimer
            </button>
          </div>
        </>
      )}
    </div>
  );
}
