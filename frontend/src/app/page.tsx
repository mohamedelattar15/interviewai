"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

import { InterviewPanel } from "@/features/interview/InterviewPanel";
import type { Language } from "@/shared/api/interviews";

export default function HomePage() {
  return (
    <Suspense fallback={<p className="container" role="status">Chargement de l’entretien…</p>}>
      <InterviewHome />
    </Suspense>
  );
}

function InterviewHome() {
  const [language, setLanguage] = useState<Language>("fr");
  const resumeId = useSearchParams().get("resume");

  return (
    <div className="container">
      <section className="card">
        <div className="page-title">
          <div>
            <p className="eyebrow">Entraînement</p>
            <h1>Votre prochain entretien</h1>
            <p className="intro">
              Une question à la fois. Relisez votre réponse avant chaque envoi.
            </p>
          </div>
          {!resumeId && (
            <div className="stack">
              <label className="muted" htmlFor="language">Langue</label>
              <select
                id="language"
                value={language}
                onChange={(event) => setLanguage(event.target.value as Language)}
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </div>
          )}
        </div>
        <InterviewPanel key={resumeId ?? "new"} language={language} resumeId={resumeId} />
      </section>
    </div>
  );
}
