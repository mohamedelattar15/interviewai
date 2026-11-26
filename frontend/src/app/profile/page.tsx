"use client";

import Link from "next/link";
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
  const [experiences, setExperiences] = useState<Profile["experience"]>([]);
  const [educations, setEducations] = useState<Profile["education"]>([]);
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
        setExperiences(loaded.experience);
        setEducations(loaded.education);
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
        experience: experiences
          .filter((item) => item.role.trim())
          .map((item) => ({
            role: item.role.trim(),
            organization: item.organization?.trim() || null,
            period: item.period?.trim() || null,
            summary: item.summary?.trim() || null,
          })),
        education: educations
          .filter((item) => item.degree.trim())
          .map((item) => ({
            degree: item.degree.trim(),
            institution: item.institution?.trim() || null,
            period: item.period?.trim() || null,
          })),
      });
      setProfile(saved);
      setExperiences(saved.experience);
      setEducations(saved.education);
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
        setExperiences(saved.experience);
        setEducations(saved.education);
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
      setExperiences(saved.experience);
      setEducations(saved.education);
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
        <div className="interview-head">
          <div>
            <p className="eyebrow">Préparation</p>
            <h1>Mon CV &amp; l’offre visée</h1>
            <p className="intro">
              1. Importez votre CV (l’IA remplit votre profil) · 2. Collez l’offre d’emploi · 3. Lancez l’entretien.
            </p>
          </div>
          <Link className="button primary" href="/">
            Passer à l’entretien →
          </Link>
        </div>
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

      <div className="split-2">
        <div className="stack">
          <section className="card">
            <p className="eyebrow">Votre dossier</p>
            <h2>Importer mon CV (PDF)</h2>
            <p className="intro">5 Mo max. L’IA extrait automatiquement votre parcours.</p>
            <form className="form" onSubmit={submitCv} style={{ marginTop: 14 }}>
              <label htmlFor="cv">Fichier PDF</label>
              <input
                id="cv"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <button className="primary" disabled={!file || uploading || analyzing}>
                {uploading || analyzing ? "Analyse en cours…" : "Envoyer et analyser le CV"}
              </button>
            </form>
            {cv && (
              <div className="stack" style={{ marginTop: 16 }}>
                <p className="success-note">
                  {cv.file_name} ({Math.round(cv.size_bytes / 1024)} Ko) · {CV_STATUS[cv.status]}{" "}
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
                  Résumé extrait{" "}
                  <span className="badge">
                    {extraction.review_status === "confirmed" ? "appliqué" : "non vérifié"}
                  </span>
                </h3>
                <p className="intro">{extraction.extracted.headline || "Titre non détecté"}</p>
                <p className="muted">
                  Compétences : {extraction.extracted.skills.slice(0, 10).join(", ") || "aucune détectée"}
                </p>
                {extraction.review_status === "unverified" && (
                  <div className="row">
                    <button className="primary" type="button" onClick={() => void applyExtraction()}>
                      Appliquer au profil
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="card">
            <p className="eyebrow">Profil candidat</p>
            <h2>Mon profil</h2>
            <p className="intro">
              Saisie manuelle possible à tout moment. Si vous envoyez un CV, l’IA peut préremplir ces
              champs, que vous pouvez ensuite corriger.
            </p>
            <form className="form" onSubmit={submitProfile} style={{ marginTop: 14 }}>
              <label htmlFor="headline">Titre professionnel / Statut (ex. Étudiant Master, Développeur)</label>
              <input
                id="headline"
                maxLength={180}
                value={headline}
                onChange={(event) => setHeadline(event.target.value)}
              />
              <label htmlFor="skills">Compétences (séparées par des virgules)</label>
              <input id="skills" value={skills} onChange={(event) => setSkills(event.target.value)} />

              <div className="row between" style={{ marginTop: 10 }}>
                <h3 style={{ margin: 0 }}>Expériences &amp; Projets académiques</h3>
                <button
                  type="button"
                  onClick={() =>
                    setExperiences([...experiences, { role: "", organization: "", period: "", summary: "" }])
                  }
                >
                  + Ajouter
                </button>
              </div>
              {experiences.length === 0 && (
                <p className="muted">Aucune expérience ou projet ajouté pour le moment.</p>
              )}
              {experiences.map((item, index) => (
                <div className="consent-box" key={`exp-edit-${index}`}>
                  <div className="row between">
                    <strong>Expérience / Projet #{index + 1}</strong>
                    <button
                      type="button"
                      onClick={() => setExperiences(experiences.filter((_, i) => i !== index))}
                    >
                      Supprimer
                    </button>
                  </div>
                  <input
                    placeholder="Poste ou nom du projet (ex. Stage Dev, Projet PFE...)"
                    maxLength={180}
                    value={item.role}
                    onChange={(event) =>
                      setExperiences(
                        experiences.map((exp, i) => (i === index ? { ...exp, role: event.target.value } : exp)),
                      )
                    }
                  />
                  <div className="grid-2">
                    <input
                      placeholder="Entreprise / École / Projet académique"
                      maxLength={180}
                      value={item.organization ?? ""}
                      onChange={(event) =>
                        setExperiences(
                          experiences.map((exp, i) =>
                            i === index ? { ...exp, organization: event.target.value } : exp,
                          ),
                        )
                      }
                    />
                    <input
                      placeholder="Période (ex. 2024 - 2025)"
                      maxLength={80}
                      value={item.period ?? ""}
                      onChange={(event) =>
                        setExperiences(
                          experiences.map((exp, i) =>
                            i === index ? { ...exp, period: event.target.value } : exp,
                          ),
                        )
                      }
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Résumé des réalisations ou technologies utilisées..."
                    maxLength={2000}
                    value={item.summary ?? ""}
                    onChange={(event) =>
                      setExperiences(
                        experiences.map((exp, i) => (i === index ? { ...exp, summary: event.target.value } : exp)),
                      )
                    }
                  />
                </div>
              ))}

              <div className="row between" style={{ marginTop: 10 }}>
                <h3 style={{ margin: 0 }}>Formations / Diplômes</h3>
                <button
                  type="button"
                  onClick={() => setEducations([...educations, { degree: "", institution: "", period: "" }])}
                >
                  + Ajouter
                </button>
              </div>
              {educations.map((edu, index) => (
                <div className="consent-box" key={`edu-edit-${index}`}>
                  <div className="row between">
                    <strong>Formation #{index + 1}</strong>
                    <button
                      type="button"
                      onClick={() => setEducations(educations.filter((_, i) => i !== index))}
                    >
                      Supprimer
                    </button>
                  </div>
                  <input
                    placeholder="Diplôme / Filière (ex. Master Génie Logiciel)"
                    maxLength={180}
                    value={edu.degree}
                    onChange={(event) =>
                      setEducations(
                        educations.map((item, i) => (i === index ? { ...item, degree: event.target.value } : item)),
                      )
                    }
                  />
                  <div className="grid-2">
                    <input
                      placeholder="École / Université"
                      maxLength={180}
                      value={edu.institution ?? ""}
                      onChange={(event) =>
                        setEducations(
                          educations.map((item, i) =>
                            i === index ? { ...item, institution: event.target.value } : item,
                          ),
                        )
                      }
                    />
                    <input
                      placeholder="Années (ex. 2023 - 2025)"
                      maxLength={80}
                      value={edu.period ?? ""}
                      onChange={(event) =>
                        setEducations(
                          educations.map((item, i) => (i === index ? { ...item, period: event.target.value } : item)),
                        )
                      }
                    />
                  </div>
                </div>
              ))}

              <button className="primary" disabled={!profile}>
                Enregistrer le profil
              </button>
            </form>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <p className="eyebrow">Poste visé</p>
            <h2>Coller l’offre d’emploi</h2>
            <p className="intro">L’IA utilisera cette annonce pour cibler ses questions.</p>
            <form className="form" onSubmit={submitJob} style={{ marginTop: 14 }}>
              <label htmlFor="title">Intitulé du poste</label>
              <input
                id="title"
                required
                maxLength={180}
                placeholder="Ex. Développeur Full-Stack"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
              <label htmlFor="company">Entreprise (facultatif)</label>
              <input
                id="company"
                maxLength={180}
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              />
              <label htmlFor="description">Texte de l’offre</label>
              <textarea
                id="description"
                required
                rows={10}
                minLength={20}
                maxLength={20000}
                placeholder="Collez ici les missions et compétences demandées…"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
              <button className="primary">Enregistrer l’offre</button>
            </form>
            {jobs.length > 0 && (
              <div className="stack" style={{ marginTop: 20 }}>
                <h3>Offres enregistrées</h3>
                <ul className="list">
                  {jobs.map((job) => (
                    <li key={job.id}>
                      <strong>{job.title}</strong>
                      {job.company ? ` — ${job.company}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
