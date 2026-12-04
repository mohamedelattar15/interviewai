"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { offerPracticeQuestion } from "@/features/interview/expressQuestions";
import { getProfile, type JobDescriptionSummary, type Profile } from "@/shared/api/candidate";
import { PageSlice } from "@/shared/ui/PageViews";
import { InlineMessage } from "@/shared/ui/PageState";
import { useDisplayPreferences } from "@/shared/ui/displayPreferences";

import {
  EMPTY_PREPARATION,
  preparationSkills,
  profileExamples,
  readJobPreparation,
  saveJobPreparation,
  skillKey,
  type JobPreparationDraft,
} from "./jobPreparationData";
import styles from "./JobPreparation.module.css";

export function JobPreparation({ job }: { job: JobDescriptionSummary }) {
  const { interviewLanguage } = useDisplayPreferences();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileStatus, setProfileStatus] = useState<"loading" | "ready" | "error">("loading");
  const [profileRequest, setProfileRequest] = useState(0);
  const [draft, setDraft] = useState(EMPTY_PREPARATION);
  const [manualSkill, setManualSkill] = useState("");
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    try {
      setDraft(readJobPreparation(job.id));
    } catch {
      setStorageError("Le stockage de ce navigateur est indisponible.");
    }
  }, [job.id]);

  useEffect(() => {
    let current = true;
    void getProfile().then(
      (loaded) => {
        if (current) {
          setProfile(loaded);
          setProfileStatus("ready");
        }
      },
      () => {
        if (current) setProfileStatus("error");
      },
    );
    return () => { current = false; };
  }, [profileRequest]);

  const skills = preparationSkills(job.analysis, draft.skills);
  const examples = profileExamples(profile);
  const nextSkill = skills.find(({ key }) => key === draft.nextSkill) ?? skills[0];
  const nextExample = nextSkill && examples.find(({ id }) => id === draft.examples[nextSkill.key]);

  function saveDraft(next: JobPreparationDraft) {
    setDraft(next);
    try {
      saveJobPreparation(job.id, next);
      setStorageError("");
    } catch {
      setStorageError("Les modifications s’affichent ici, mais le navigateur n’a pas pu les enregistrer.");
    }
  }

  function addSkill(event: React.FormEvent) {
    event.preventDefault();
    const label = manualSkill.trim().replace(/\s+/g, " ");
    const key = skillKey(label);
    if (!key) return;
    const manualSkills = skills.some((skill) => skill.key === key) ? draft.skills : [...draft.skills, label];
    saveDraft({ ...draft, skills: manualSkills, nextSkill: key });
    setManualSkill("");
  }

  return (
    <div className="container compact">
      <header className="workspace-header">
        <div className="workspace-heading">
          <h1>Préparer cette offre</h1>
          <div className="row">
            {job.source_url && <a href={job.source_url} target="_blank" rel="noreferrer">Annonce d’origine</a>}
            <Link href="/job">Retour aux offres</Link>
          </div>
        </div>
        <p className="item-meta">{job.title}{job.company && ` · ${job.company}`}</p>
      </header>
      <div className={styles.workspace}>
        <section className={`card ${styles.panel}`} aria-labelledby="preparation-skills">
          <h2 id="preparation-skills">Compétences et exemples</h2>
          {storageError && <InlineMessage tone="error">{storageError}</InlineMessage>}
          {profileStatus === "loading" && <InlineMessage>Chargement des exemples du profil…</InlineMessage>}
          {profileStatus === "error" && (
            <div className="row">
              <InlineMessage tone="error">Impossible de charger les exemples du profil.</InlineMessage>
              <button type="button" onClick={() => {
                setProfileStatus("loading");
                setProfileRequest((request) => request + 1);
              }}>Réessayer</button>
            </div>
          )}
          {profileStatus === "ready" && examples.length === 0 && (
            <p className="item-meta">Ajoutez une expérience ou un projet dans <Link href="/profile">Profil et CV</Link> pour l’associer à une compétence.</p>
          )}
          {skills.length === 0 ? (
            <InlineMessage>Ajoutez une compétence depuis l’annonce pour commencer.</InlineMessage>
          ) : (
            <PageSlice items={skills} size={4} label="Pages des compétences">
              {(visible) => (
                <ul className={`list ${styles.skills}`}>
                  {visible.map(({ key, label, category }) => {
                    const assigned = Object.hasOwn(draft.examples, key) ? draft.examples[key] : "";
                    const available = examples.some(({ id }) => id === assigned);
                    return (
                      <li key={key}>
                        <div className="row between"><strong>{label}</strong><span className="badge">{category}</span></div>
                        <label className={styles.field}>
                          <span className="item-meta">Exemple à présenter</span>
                          <select
                            aria-label={`Exemple pour ${label}`}
                            value={assigned}
                            disabled={examples.length === 0 && !assigned}
                            onChange={(event) => {
                              const examples = { ...draft.examples, [key]: event.target.value };
                              if (!event.target.value) delete examples[key];
                              saveDraft({ ...draft, examples, nextSkill: key });
                            }}
                          >
                            <option value="">Choisir une expérience ou un projet</option>
                            {assigned && !available && <option value={assigned}>Exemple indisponible</option>}
                            {examples.map(({ id, label: example }) => <option key={id} value={id}>{example}</option>)}
                          </select>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </PageSlice>
          )}
          <form className={styles.addSkill} onSubmit={addSkill}>
            <label className={styles.field}>
              <span className="item-meta">Compétence à ajouter</span>
              <input maxLength={120} value={manualSkill} onChange={(event) => setManualSkill(event.target.value)} />
            </label>
            <button type="submit" disabled={!manualSkill.trim()}>Ajouter</button>
          </form>
          <p className="item-meta">Les ajouts et les associations sont enregistrés dans ce navigateur.</p>
        </section>
        <section className={`card ${styles.panel}`} aria-labelledby="preparation-exercise">
          <h2 id="preparation-exercise">Prochain exercice</h2>
          {nextSkill ? (
            <>
              <label className={styles.field}>
                <span className="item-meta">Compétence à pratiquer</span>
                <select value={nextSkill.key} onChange={(event) => saveDraft({ ...draft, nextSkill: event.target.value })}>
                  {skills.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              {nextExample && (
                <div className="recap">
                  <strong>{nextExample.label}</strong>
                  {nextExample.summary && <p className={styles.example}>{nextExample.summary}</p>}
                </div>
              )}
              <p className="item-meta">Préparez un exemple qui décrit votre rôle, vos actions et le résultat.</p>
              <div>
                <Link className="button primary" href={{
                  pathname: "/",
                  query: { mode: "express", question: offerPracticeQuestion(interviewLanguage, job.id, nextSkill.label).id },
                }}>
                  Lancer l’exercice
                </Link>
              </div>
            </>
          ) : (
            <InlineMessage>Ajoutez une compétence pour lancer un exercice ciblé.</InlineMessage>
          )}
        </section>
      </div>
    </div>
  );
}
