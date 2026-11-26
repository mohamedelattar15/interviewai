"use client";

import { useState } from "react";

import { deleteCv, uploadCv, type CvDocument, type CvExtraction } from "@/shared/api/candidate";

const STATUS: Record<CvDocument["status"], string> = {
  uploaded: "envoyé",
  extracted: "analysé",
  needs_manual_entry: "texte illisible",
  extraction_failed: "analyse échouée",
};

export function CvImport({
  cv,
  extraction,
  onUploaded,
  onAnalyzed,
  onApplied,
  onRemoved,
  onError,
}: {
  cv: CvDocument | null;
  extraction: CvExtraction | null;
  onUploaded: (document: CvDocument) => void;
  onAnalyzed: () => Promise<void>;
  onApplied: () => Promise<void>;
  onRemoved: () => void;
  onError: (message: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    onError("");
    try {
      onUploaded(await uploadCv(file));
      setFile(null);
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!cv) return;
    try {
      await deleteCv(cv.id);
      onRemoved();
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : "Suppression impossible.");
    }
  }

  return (
    <div className="stack">
      <form className="cv-row" onSubmit={submit}>
        <label className="file-drop" htmlFor="cv">
          <input
            id="cv"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <span className="file-drop-title">{file ? file.name : "Choisir un CV PDF"}</span>
          <span className="hint">5 Mo maximum · texte extrait puis nettoyé avant l’IA</span>
        </label>
        <button className="primary" disabled={!file || busy}>
          {busy ? "Envoi…" : "Envoyer le CV"}
        </button>
      </form>

      {cv && (
        <div className="file-row">
          <span className="file-name">{cv.file_name}</span>
          <span className="badge">{STATUS[cv.status]}</span>
          <button type="button" className="icon-button" onClick={() => void remove()}>
            Supprimer
          </button>
        </div>
      )}

      {cv && !extraction && (
        <button type="button" onClick={() => void onAnalyzed()}>
          Extraire les informations avec l’IA
        </button>
      )}

      {extraction && (
        <div className="stack">
          <div className="row between">
            <h3 style={{ margin: 0 }}>Résumé extrait</h3>
            <span className="badge">
              {extraction.review_status === "confirmed" ? "appliqué" : "non vérifié"}
            </span>
          </div>
          <p className="item-body">{extraction.extracted.headline || "Titre non détecté"}</p>
          <p className="item-meta">
            {extraction.extracted.experience.length} expérience(s) ·{" "}
            {extraction.extracted.education.length} formation(s) ·{" "}
            {extraction.extracted.skills.length} compétence(s)
          </p>
          {extraction.review_status === "unverified" && (
            <button className="primary" type="button" onClick={() => void onApplied()}>
              Appliquer au profil
            </button>
          )}
        </div>
      )}
    </div>
  );
}
