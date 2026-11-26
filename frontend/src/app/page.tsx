"use client";



import { useState } from "react";



import { InterviewPanel } from "@/features/interview/InterviewPanel";

import type { Language } from "@/shared/api/interviews";



export default function HomePage() {

  const [language, setLanguage] = useState<Language>("fr");



  return (

    <div className="container">

      <section className="card">

        <div className="interview-head">

          <div>

            <p className="eyebrow">Entraînement</p>

            <h1>Votre prochain entretien</h1>

            <p className="intro">

              Une question à la fois, lue à voix haute. Relisez la transcription avant chaque envoi.

            </p>

          </div>

          <div className="stack">

            <label className="muted" htmlFor="language">

              Langue

            </label>

            <select

              id="language"

              value={language}

              onChange={(event) => setLanguage(event.target.value as Language)}

            >

              <option value="fr">Français</option>

              <option value="en">English</option>

            </select>

          </div>

        </div>

        <InterviewPanel language={language} />

      </section>

      <section className="card">

        <p className="privacy-note">

          Prototype local : le service vocal du navigateur peut recevoir l’audio. Les réponses confirmées sont

          envoyées à DeepSeek et conservées dans PostgreSQL jusqu’à la suppression de la base ou de votre compte.

          Utilisez uniquement des réponses fictives, sans données personnelles.

        </p>

      </section>

    </div>

  );

}

