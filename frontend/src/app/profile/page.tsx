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
import { ViewPicker } from "@/shared/ui/PageViews";
import { InlineMessage } from "@/shared/ui/PageState";

const VIEWS = [
  { id: "cv", label: "CV" },
  { id: "profile", label: "Informations" },
  { id: "experience", label: "Expériences" },
  { id: "education", label: "Formations" },
  { id: "projects", label: "Projets" },
] as const;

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
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("cv");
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
    <div className="container compact">
      <section className="card">
        <div className="interview-head">
          <div>
            <h1>Mon parcours</h1>
          </div>
          <Link className="button primary" href="/job">
            Offre visée →
          </Link>
        </div>
        <div className="workspace-toolbar" style={{ marginTop: 12 }}>
          <ViewPicker label="Sections du profil" options={VIEWS} value={view} onChange={setView} />
        </div>
        {(error || message) && (
          <div className="stack" style={{ marginTop: 16 }}>
            {error && <InlineMessage tone="error">{error}</InlineMessage>}
            {message && <InlineMessage tone="success">{message}</InlineMessage>}
          </div>
        )}
      </section>

      <div className="split-2" hidden={view !== "cv"}>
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
        </section>
      </div>

      <section className="card" hidden={view !== "profile"}>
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

      <section className="card" hidden={view === "cv" || view === "profile"}>
              <form className="form" onSubmit={submitProfile}>
                <div hidden={view !== "experience"}><ExperienceList items={experiences} onChange={setExperiences} /></div>
                <div hidden={view !== "education"}><EducationList items={educations} onChange={setEducations} /></div>
                <div hidden={view !== "projects"}><ProjectList items={projects} onChange={setProjects} /></div>
                <button className="primary" disabled={!profile}>
                  Enregistrer le parcours
                </button>
              </form>
      </section>
    </div>
  );
}
