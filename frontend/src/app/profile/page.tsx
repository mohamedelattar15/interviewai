"use client";

import { useEffect, useState } from "react";

import {
  analyzeCv,
  confirmCvExtraction,
  createJobDescription,
  deleteCv,
  getProfile,
  listJobDescriptions,
  saveProfile,
  uploadCv,
  type CvDocument,
  type CvExtraction,
  type JobDescriptionSummary,
  type Profile,
} from "@/shared/api/candidate";

const CV_STATUS: Record<CvDocument["status"], string> = {
  uploaded: "Enregistré, non analysé",
  extracted: "Analysé par l’IA",
  needs_manual_entry: "Saisie manuelle nécessaire",
  extraction_failed: "Analyse impossible",
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [headline, setHeadline] = useState("");
  const [skills, setSkills] = useState("");
  const [role, setRole] = useState("");
  const [organization, setOrganization] = useState("");
  const [summary, setSummary] = useState("");
  const [jobs, setJobs] = useState<JobDescriptionSummary[]>([]);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [cv, setCv] = useState<CvDocument | null>(null);
  const [uploading, setUploading] = useState(false);
  const [extraction, setExtraction] = useState<CvExtraction | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void Promise.all([getProfile(), listJobDescriptions()])
      .then(([loaded, jobList]) => {
        setProfile(loaded);
        setHeadline(loaded.headline ?? "");
        setSkills(loaded.skills.join(", "));
        const first = loaded.experience[0];
        setRole(first?.role ?? "");
        setOrganization(first?.organization ?? "");
        setSummary(first?.summary ?? "");
        setJobs(jobList);
      })
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Chargement impossible."),
      );
  }, []);

  async function submitProfile(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const saved = await saveProfile({
        headline: headline.trim() || null,
        skills: skills.split(",").map((item) => item.trim()).filter(Boolean),
        experience: role.trim()
          ? [{ role: role.trim(), organization: organization.trim() || null, summary: summary.trim() || null }]
          : [],
        education: profile?.education ?? [],
      });
      setProfile(saved);
      setMessage("Profil enregistré.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    }
  }

  async function submitJob(event: React.FormEvent) {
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
      setMessage("Description de poste enregistrée.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    }
  }

  async function submitCv(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return;
    setError("");
    setMessage("");
    setUploading(true);
    try {
      const created = await uploadCv(file);
      setCv(created);
      setFile(null);
      setAnalyzing(true);
      try {
        const extracted = await analyzeCv(created.id);
        setExtraction(extracted);
        const saved = await confirmCvExtraction(created.id);
        setProfile(saved);
        setHeadline(saved.headline ?? "");
        setSkills(saved.skills.join(", "));
        const first = saved.experience[0];
        setRole(first?.role ?? "");
        setOrganization(first?.organization ?? "");
        setSummary(first?.summary ?? "");
        setExtraction({ ...extracted, review_status: "confirmed" });
        setMessage("CV analysé et profil mis à jour automatiquement.");
      } catch (analysisError) {
        setError(
          analysisError instanceof Error
            ? `${analysisError.message} Vous pouvez compléter le profil manuellement ci-dessous.`
            : "Analyse du CV impossible. Complétez le profil manuellement.",
        );
      } finally {
        setAnalyzing(false);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Envoi impossible.");
    } finally {
      setUploading(false);
    }
  }

  async function runAnalysis() {
    if (!cv) return;
    setError("");
    setMessage("");
    setAnalyzing(true);
    try {
      setExtraction(await analyzeCv(cv.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analyse impossible.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function applyExtraction() {
    if (!cv) return;
    setError("");
    try {
      const saved = await confirmCvExtraction(cv.id);
      setProfile(saved);
      setHeadline(saved.headline ?? "");
      setSkills(saved.skills.join(", "));
      setExtraction({ ...extraction!, review_status: "confirmed" });
      setMessage("Profil prérempli depuis le CV. Vérifiez et corrigez les champs.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Préremplissage impossible.");
    }
  }

  async function removeCv() {
    if (!cv) return;
    setError("");
    try {
      await deleteCv(cv.id);
      setCv(null);
      setExtraction(null);
      setMessage("CV supprimé.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Suppression impossible.");
    }
  }

  return (
    <div className="container">
      <section className="card">
        <p className="eyebrow">Contexte candidat</p>
        <h1>Profil et poste visé</h1>
        <p className="intro">
          Ces informations servent à préparer les questions. Rien n’est envoyé à DeepSeek avant votre accord.
        </p>
        {error && (
          <p className="notice" role="alert" style={{ marginTop: 16 }}>
            {error}
          </p>
        )}
        {message && (
          <p className="success-note" role="status" style={{ marginTop: 16 }}>
            {message}
          </p>
        )}
      </section>

      <section className="card">
        <h2>Mon profil</h2>
        <form className="form" onSubmit={submitProfile}>
          <label htmlFor="headline">Titre professionnel</label>
          <input id="headline" maxLength={180} value={headline} onChange={(event) => setHeadline(event.target.value)} />
          <label htmlFor="skills">Compétences</label>
          <p className="hint">Séparées par des virgules.</p>
          <input id="skills" value={skills} onChange={(event) => setSkills(event.target.value)} />
          <label htmlFor="role">Expérience principale — intitulé</label>
          <input id="role" maxLength={180} value={role} onChange={(event) => setRole(event.target.value)} />
          <label htmlFor="organization">Organisation</label>
          <input
            id="organization"
            maxLength={180}
            value={organization}
            onChange={(event) => setOrganization(event.target.value)}
          />
          <label htmlFor="summary">Résumé de l’expérience</label>
          <textarea id="summary" rows={4} maxLength={2000} value={summary} onChange={(event) => setSummary(event.target.value)} />
          <button className="primary" disabled={!profile}>
            Enregistrer le profil
          </button>
        </form>
      </section>

      <section className="card">
        <h2>CV</h2>
        <p className="intro">PDF uniquement, 5 Mo maximum, stocké dans un dossier privé du serveur.</p>
        <form className="form" onSubmit={submitCv} style={{ marginTop: 14 }}>
          <label htmlFor="cv">Fichier PDF</label>
          <input
            id="cv"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <button className="primary" disabled={!file || uploading}>
            {uploading ? "Envoi…" : "Envoyer le CV"}
          </button>
        </form>
        {cv && (
          <div className="stack" style={{ marginTop: 16 }}>
            <p className="success-note">
              {cv.file_name} — {Math.round(cv.size_bytes / 1024)} Ko · {CV_STATUS[cv.status]}{" "}
              <button type="button" onClick={() => void removeCv()}>
                Supprimer
              </button>
            </p>
            {!extraction && (
              <div className="row">
                <button type="button" disabled={analyzing} onClick={() => void runAnalysis()}>
                  {analyzing ? "Analyse par l’IA…" : "Extraire les informations avec l’IA"}
                </button>
              </div>
            )}
          </div>
        )}
        {extraction && (
          <div className="stack" style={{ marginTop: 16 }}>
            <h3>
              Informations extraites <span className="badge">non vérifiées</span>
            </h3>
            <p className="intro">{extraction.extracted.headline || "Titre non détecté"}</p>
            <p className="intro">
              Compétences : {extraction.extracted.skills.join(", ") || "aucune détectée"}
            </p>
            <ul className="list">
              {extraction.extracted.experience.map((item, index) => (
                <li key={`exp-${index}`}>
                  {item.role} {item.organization ? `— ${item.organization}` : ""} {item.years}
                </li>
              ))}
              {extraction.extracted.education.map((item, index) => (
                <li key={`edu-${index}`}>
                  {item.degree} {item.institution ? `— ${item.institution}` : ""} {item.years}
                </li>
              ))}
            </ul>
            {extraction.review_status === "unverified" && (
              <div className="row">
                <button className="primary" type="button" onClick={() => void applyExtraction()}>
                  Utiliser ces informations
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Description de poste</h2>
        <form className="form" onSubmit={submitJob}>
          <label htmlFor="title">Intitulé du poste</label>
          <input id="title" required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} />
          <label htmlFor="company">Entreprise (facultatif)</label>
          <input id="company" maxLength={180} value={company} onChange={(event) => setCompany(event.target.value)} />
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            required
            rows={7}
            minLength={20}
            maxLength={20000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <button className="primary">Ajouter la description</button>
        </form>
        {jobs.length > 0 && (
          <ul className="list" style={{ marginTop: 16 }}>
            {jobs.map((job) => (
              <li key={job.id}>
                <strong>{job.title}</strong>
                {job.company ? ` — ${job.company}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
