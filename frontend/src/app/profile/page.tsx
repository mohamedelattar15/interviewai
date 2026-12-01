"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { CvImport } from "@/features/profile/CvImport";
import {
  CompletenessCard,
  EducationList,
  ExperienceList,
  HeadlineField,
  ProjectList,
  SkillChips,
  type ProjectItem,
} from "@/features/profile/ProfileItems";
import {
  analyzeCv,
  confirmCvExtraction,
  getProfile,
  listCvs,
  saveProfile,
  type CvDocument,
  type CvExtraction,
  type Profile,
} from "@/shared/api/candidate";

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [headline, setHeadline] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [experiences, setExperiences] = useState<Profile["experience"]>([]);
  const [educations, setEducations] = useState<Profile["education"]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [cv, setCv] = useState<CvDocument | null>(null);
  const [cvVersions, setCvVersions] = useState<CvDocument[]>([]);
  const [extraction, setExtraction] = useState<CvExtraction | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void Promise.all([getProfile(), listCvs().catch(() => [])])
      .then(([loaded, cvs]) => {
        setProfile(loaded);
        setHeadline(loaded.headline ?? "");
        setSkills(loaded.skills);
        setExperiences(loaded.experience);
        setEducations(loaded.education);
        setProjects(loaded.projects ?? []);
        setCvVersions(cvs);
        if (cvs.length > 0) setCv(cvs[0]);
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
        skills,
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
        projects: projects
          .filter((item) => item.name.trim())
          .map((item) => ({
            name: item.name.trim(),
            summary: item.summary?.trim() || null,
            kind: item.kind ?? "project",
            reference: item.reference?.trim() || null,
          })),
      });
      setProfile(saved);
      setExperiences(saved.experience);
      setEducations(saved.education);
      setProjects(saved.projects ?? []);
      setMessage("Profil enregistré.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enregistrement impossible.");
    }
  }

  async function runAnalysis() {
    if (!cv) return;
    setError("");
    setMessage("");
    try {
      setExtraction(await analyzeCv(cv.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analyse impossible.");
    }
  }

  async function applyExtraction() {
    if (!cv) return;
    setError("");
    try {
      const saved = await confirmCvExtraction(cv.id);
      setProfile(saved);
      setHeadline(saved.headline ?? "");
      setSkills(saved.skills);
      setExperiences(saved.experience);
      setEducations(saved.education);
      setProjects(saved.projects ?? []);
      setExtraction({ ...extraction!, review_status: "confirmed" });
      setMessage("Profil prérempli depuis le CV. Vérifiez et corrigez les champs.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Préremplissage impossible.");
    }
  }

  return (
    <div className="container">
      <section className="card">
        <div className="interview-head">
          <div>
            <p className="eyebrow">Profil candidat</p>
            <h1>Mon parcours</h1>
            <p className="intro">
              Saisissez vos expériences et formations, ou importez un CV pour préremplir ce profil.
            </p>
          </div>
          <Link className="button primary" href="/job">
            Offre visée →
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
        <section className="card">
          <div className="section-head">
            <div>
              <p className="eyebrow">Import</p>
              <h2>Mon CV</h2>
            </div>
          </div>
          <p className="intro">Facultatif. L’IA propose un parcours que vous validez ensuite.</p>
          <CvImport
            cv={cv}
            extraction={extraction}
            onUploaded={(document) => {
              setCv(document);
              setCvVersions((prev) => [document, ...prev]);
              setExtraction(null);
              setMessage("CV envoyé. Lancez l’extraction pour préremplir le profil.");
            }}
            onAnalyzed={runAnalysis}
            onApplied={applyExtraction}
            onRemoved={() => {
              const remaining = cvVersions.filter((item) => item.id !== cv?.id);
              setCvVersions(remaining);
              setCv(remaining[0] ?? null);
              setExtraction(null);
              setMessage("CV supprimé.");
            }}
            onError={(err) => {
              setError(err);
              setShowManual(true);
            }}
          />
          {cvVersions.length > 1 && (
            <div className="stack" style={{ marginTop: 14 }}>
              <label htmlFor="cv-version">Versions enregistrées ({cvVersions.length})</label>
              <select
                id="cv-version"
                value={cv?.id ?? ""}
                onChange={(event) => {
                  const chosen = cvVersions.find((item) => item.id === event.target.value) ?? null;
                  setCv(chosen);
                  setExtraction(null);
                }}
              >
                {cvVersions.map((item, idx) => (
                  <option key={item.id} value={item.id}>
                    {idx === 0 ? "Dernier : " : ""}
                    {item.file_name} ({new Date(item.created_at).toLocaleDateString("fr-FR")})
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        <section className="card">
          <CompletenessCard
            headline={headline}
            skills={skills}
            experiences={experiences}
            educations={educations}
            projects={projects}
          />
          <div className="row" style={{ marginTop: 14 }}>
            <button type="button" onClick={() => setShowManual((prev) => !prev)}>
              {showManual ? "Masquer l’édition manuelle" : "Modifier manuellement le profil"}
            </button>
          </div>
        </section>
      </div>

      {showManual && (
        <div className="stack">
            <section className="card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Saisie</p>
                  <h2>Informations</h2>
                </div>
              </div>
              <form className="form" onSubmit={submitProfile}>
                <HeadlineField value={headline} onChange={setHeadline} />
                <label>Compétences</label>
                <SkillChips skills={skills} onChange={setSkills} />
                <button className="primary" disabled={!profile}>
                  Enregistrer le profil
                </button>
              </form>
            </section>

            <section className="card">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Parcours</p>
                  <h2>Expériences, formations, projets et publications</h2>
                </div>
              </div>
              <form className="form" onSubmit={submitProfile}>
                <ExperienceList items={experiences} onChange={setExperiences} />
                <EducationList items={educations} onChange={setEducations} />
                <ProjectList items={projects} onChange={setProjects} />
                <button className="primary" disabled={!profile}>
                  Enregistrer le parcours
                </button>
              </form>
            </section>
        </div>
      )}
    </div>
  );
}
