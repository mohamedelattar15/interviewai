"use client";

import { useState } from "react";

import type { JobDescriptionSummary } from "@/shared/api/candidate";

export function JobCard({
  job,
  onActivate,
  onDelete,
  onSave,
}: {
  job: JobDescriptionSummary;
  onActivate: () => Promise<void>;
  onDelete: () => Promise<void>;
  onSave: (input: {
    title: string;
    company: string | null;
    description_text: string;
  }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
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
          <p className="item-title">{job.title}</p>
          <p className="item-meta">
            {job.company ? `${job.company} · ` : ""}
            {new Date(job.created_at).toLocaleDateString("fr-FR")}
          </p>
        </div>
        {job.is_active && <span className="badge">Utilisée par l’entretien</span>}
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
          <div className="row">
            <button type="button" className="icon-button" onClick={() => setOpen(!open)}>
              {open ? "Masquer" : "Aperçu"}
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
