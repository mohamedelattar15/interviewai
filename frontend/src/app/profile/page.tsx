"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { CvImport } from "@/features/profile/CvImport";
import {
  EducationList,
  ExperienceList,
  ProjectList,
  type ProjectItem,
} from "@/features/profile/ProfileItems";
import {
  analyzeCv,
  confirmCvExtraction,
  getProfile,
  saveProfile,
  type CvDocument,
  type CvExtraction,
  type Profile,
} from "@/shared/api/candidate";

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [headline, setHeadline] = useState("");
  const [skills, setSkills] = useState("");
  const [experiences, setExperiences] = useState<Profile["experience"]>([]);
  const [educations, setEducations] = useState<Profile["education"]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [cv, setCv] = useState<CvDocument | null>(null);
  const [extraction, setExtraction] = useState<CvExtraction | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void getProfile()
      .then((loaded) => {
        setProfile(loaded);
        setHeadline(loaded.headline ?? "");
        setSkills(loaded.skills.join(", "));
        setExperiences(loaded.experience);
        setEducations(loaded.education);
        setProjects(loaded.projects ?? []);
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
      setMessage("Profil enregistr?.");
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
      setSkills(saved.skills.join(", "));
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
              <p className="eyebrow">Saisie</p>
              <h2>Informations</h2>
            </div>
          </div>
          <form className="form" onSubmit={submitProfile}>
            <label htmlFor="headline">Titre professionnel / statut</label>
            <input
              id="headline"
              maxLength={180}
              placeholder="Étudiant Master, Développeur…"
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
            />
            <label htmlFor="skills">Compétences</label>
            <input
              id="skills"
              placeholder="Python, FastAPI, SQL…"
              value={skills}
              onChange={(event) => setSkills(event.target.value)}
            />
            <button className="primary" disabled={!profile}>
              Enregistrer le profil
            </button>
          </form>
        </section>
      </div>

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
  );
}
