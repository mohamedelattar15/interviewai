"use client";

import { useState } from "react";

import { deleteCv, suggestWriting, uploadCv, type CvDocument, type CvExtraction } from "@/shared/api/candidate";

const STATUS: Record<CvDocument["status"], string> = {
  uploaded: "envoyé",
  extracted: "analysé",
  needs_manual_entry: "texte illisible",
  extraction_failed: "analyse échouée",
};

function extractionChecks(extraction: CvExtraction["extracted"]): string[] {
  const notes: string[] = [];
  const seenSkills = new Set<string>();
  const dupSkills: string[] = [];
  for (const skill of extraction.skills) {
    const key = skill.trim().toLowerCase();
    if (!key) continue;
    if (seenSkills.has(key)) dupSkills.push(skill);
    else seenSkills.add(key);
  }
  if (dupSkills.length > 0) {
    notes.push(`Compétences en doublon détectées : ${dupSkills.join(", ")}`);
  }

  const seenExp = new Set<string>();
  let dupExp = 0;
  let missingExpDates = 0;
  for (const exp of extraction.experience) {
    const key = `${exp.role.trim().toLowerCase()}|${exp.organization.trim().toLowerCase()}`;
    if (key !== "|" && seenExp.has(key)) dupExp += 1;
    seenExp.add(key);
    if (!exp.years.trim()) missingExpDates += 1;
  }
  if (dupExp > 0) notes.push(`${dupExp} expérience(s) potentiellement en doublon.`);
  if (missingExpDates > 0) notes.push(`${missingExpDates} expérience(s) sans dates précises.`);

  const missingEduDates = extraction.education.filter((edu) => !edu.years.trim()).length;
  if (missingEduDates > 0) notes.push(`${missingEduDates} formation(s) sans dates précises.`);
  return notes;
}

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
              {extraction.review_status === "confirmed" ? "Vérifié dans le profil" : "Non vérifié (extrait du CV)"}
            </span>
          </div>
          <p className="item-body">{extraction.extracted.headline || "Titre non détecté"}</p>
          <p className="item-meta">
            {extraction.extracted.experience.length} expérience(s) ·{" "}
            {extraction.extracted.education.length} formation(s) ·{" "}
            {extraction.extracted.projects.length} projet(s) ·{" "}
            {extraction.extracted.skills.length} compétence(s)
          </p>
          {extractionChecks(extraction.extracted).length > 0 && (
            <div className="notice">
              <strong>Vérifications qualité :</strong>
              <ul>
                {extractionChecks(extraction.extracted).map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          )}
          {extraction.missing_details.length > 0 && (
            <div className="notice">
              <strong>À compléter après application :</strong>
              <ul>
                {extraction.missing_details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </div>
          )}
          {extraction.review_status === "unverified" && (
            <button className="primary" type="button" onClick={() => void onApplied()}>
              Appliquer au profil
            </button>
          )}
        </div>
      )}

      <WritingAssistant />
    </div>
  );
}

function WritingAssistant() {
  const [field, setField] = useState<"headline" | "experience" | "project" | "summary" | "skill">("summary");
  const [context, setContext] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [rationale, setRationale] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask() {
    setBusy(true);
    setError("");
    try {
      const result = await suggestWriting({ field, context: context.trim(), language: "fr" });
      setSuggestion(result.suggestion);
      setRationale(result.rationale);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Suggestion impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="consent-box">
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>Assistant de rédaction IA (optionnel)</summary>
      <div className="stack" style={{ marginTop: 10 }}>
      <p className="item-meta">
        Propose une reformulation à partir de votre texte. Aucune qualification, date ou compétence
        n’est inventée.
      </p>
      <div className="field-row">
        <div>
          <label htmlFor="writing-field">Champ</label>
          <div className="field-frame">
            <select
              id="writing-field"
              value={field}
              onChange={(event) => setField(event.target.value as typeof field)}
            >
              <option value="summary">Résumé professionnel</option>
              <option value="headline">Titre professionnel</option>
              <option value="experience">Résumé d’expérience</option>
              <option value="project">Description de projet</option>
              <option value="skill">Description de compétence</option>
            </select>
          </div>
        </div>
      </div>
      <textarea
        aria-label="Votre texte"
        rows={4}
        maxLength={4000}
        placeholder="Collez votre texte actuel…"
        value={context}
        onChange={(event) => setContext(event.target.value)}
      />
      <button type="button" disabled={busy || context.trim().length < 5} onClick={() => void ask()}>
        {busy ? "Rédaction…" : "Proposer une version"}
      </button>
      {error && <p className="notice" role="alert">{error}</p>}
      {suggestion && (
        <div className="success-note">
          <p style={{ margin: 0 }}>{suggestion}</p>
          {rationale && <p className="item-meta" style={{ margin: "6px 0 0" }}>{rationale}</p>}
          <button type="button" onClick={() => void navigator.clipboard?.writeText(suggestion)}>
            Copier
          </button>
        </div>
      )}
      </div>
    </details>
  );
}
