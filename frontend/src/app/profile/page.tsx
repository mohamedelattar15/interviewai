"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { CvImport } from "@/features/profile/CvImport";
import { EducationList, ExperienceList } from "@/features/profile/ProfileItems";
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
            <p className="eyebrow">Pr?paration</p>
            <h1>Mon CV &amp; l?offre vis?e</h1>
            <p className="intro">
              Importez votre CV ou saisissez votre parcours, ajoutez l?offre, puis lancez l?entretien.
            </p>
          </div>
          <Link className="button primary" href="/">
            Passer ? l?entretien ?
          </Link>
        </div>
        {(error || message) && (
          <div className="stack" style={{ marginTop: 16 }}>
            {error && <p className="notice" role="alert">{error}</p>}
            {message && <p className="success-note" role="status">{message}</p>}
          </div>
        )}
      </section>

      <div className="split-2">
        <div className="stack">
          <section className="card">
            <div className="section-head">
              <div>
                <p className="eyebrow">?tape 1</p>
                <h2>CV</h2>
              </div>
            </div>
            <CvImport
              cv={cv}
              extraction={extraction}
              onUploaded={(document) => {
                setCv(document);
                setExtraction(null);
                setMessage("CV envoy?. Lancez l?extraction pour pr?remplir le profil.");
              }}
              onAnalyzed={runAnalysis}
              onApplied={applyExtraction}
              onRemoved={() => {
                setCv(null);
                setExtraction(null);
                setMessage("CV supprim?.");
              }}
              onError={setError}
            />
          </section>

          <section className="card">
            <div className="section-head">
              <div>
                <p className="eyebrow">?tape 2</p>
                <h2>Mon profil</h2>
              </div>
            </div>
            <p className="intro">Saisie manuelle possible ? tout moment, avec ou sans CV.</p>
            <form className="form" onSubmit={submitProfile}>
              <div className="field-row">
                <div>
                  <label htmlFor="headline">Titre professionnel / statut</label>
                  <input
                    id="headline"
                    maxLength={180}
                    placeholder="?tudiant Master, D?veloppeur?"
                    value={headline}
                    onChange={(event) => setHeadline(event.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="skills">Comp?tences</label>
                  <input
                    id="skills"
                    placeholder="Python, FastAPI, SQL?"
                    value={skills}
                    onChange={(event) => setSkills(event.target.value)}
                  />
                </div>
              </div>

              <ExperienceList items={experiences} onChange={setExperiences} />
              <EducationList items={educations} onChange={setEducations} />

              <button className="primary" disabled={!profile}>
                Enregistrer le profil
              </button>
            </form>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="section-head">
              <div>
                <p className="eyebrow">?tape 3</p>
                <h2>Offre vis?e</h2>
              </div>
            </div>
            <p className="intro">L?IA utilise cette annonce pour cibler ses questions.</p>
            <form className="form" onSubmit={submitJob}>
              <div className="field-row">
                <div>
                  <label htmlFor="title">Intitul? du poste</label>
                  <input
                    id="title"
                    required
                    maxLength={180}
                    placeholder="D?veloppeur Full-Stack"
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
                rows={8}
                minLength={20}
                maxLength={20000}
                placeholder="Collez ici l?annonce compl?te?"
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
                    {job.company ? ` ? ${job.company}` : ""}
                    <span className="item-meta">
                      {new Date(job.created_at).toLocaleDateString("fr-FR")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
