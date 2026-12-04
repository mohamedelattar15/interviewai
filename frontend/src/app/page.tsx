"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

import { InterviewPanel } from "@/features/interview/InterviewPanel";
import { ExpressPractice } from "@/features/interview/ExpressPractice";
import type { Language } from "@/shared/api/interviews";
import { useDisplayPreferences } from "@/shared/ui/displayPreferences";

export default function HomePage() {
  return (
    <Suspense fallback={<p className="container" role="status">Chargement de l’entretien…</p>}>
      <InterviewHome />
    </Suspense>
  );
}

function InterviewHome() {
  const [language, setLanguage] = useState<Language | null>(null);
  const { interviewLanguage } = useDisplayPreferences();
  const params = useSearchParams();
  const resumeId = params.get("resume");
  const mode = params.get("mode");
  const questionId = params.get("question");

  if (!resumeId && mode === "express") {
    return (
      <div className="container compact">
        <section className="card">
          <ExpressPractice key={questionId ?? "express"} questionId={questionId} defaultLanguage={interviewLanguage} />
        </section>
      </div>
    );
  }

  if (!resumeId && mode !== "simulation") {
    return (
      <div className="container compact">
        <header className="workspace-heading"><h1>Préparer un entretien</h1></header>
        <div className="grid-2">
          <section className="card">
            <h2>Entraînement express</h2>
            <p className="muted">Une question à l’écrit, chrono facultatif et auto-évaluation. Sans API IA.</p>
            <Link className="button primary" href="/?mode=express">Pratiquer une question</Link>
          </section>
          <section className="card">
            <h2>Simulation complète</h2>
            <p className="muted">Plusieurs questions, relances et rapport personnalisé. À l’oral ou à l’écrit.</p>
            <Link className="button" href="/?mode=simulation">Préparer une simulation</Link>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="container compact">
      {!resumeId && <div><Link href="/">Changer de mode</Link></div>}
      <section className="card">
        <InterviewPanel
          key={resumeId ?? "new"}
          language={language ?? interviewLanguage}
          onLanguageChange={setLanguage}
          resumeId={resumeId}
        />
      </section>
    </div>
  );
}
