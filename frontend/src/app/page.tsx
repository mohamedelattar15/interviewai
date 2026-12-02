"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

import { InterviewPanel } from "@/features/interview/InterviewPanel";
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
  const resumeId = useSearchParams().get("resume");

  return (
    <div className="container">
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
