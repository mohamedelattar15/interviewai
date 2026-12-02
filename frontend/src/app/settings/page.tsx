"use client";

import { useState, useSyncExternalStore } from "react";

import {
  resetDisplayPreferences,
  updateDisplayPreferences,
  useDisplayPreferences,
} from "@/shared/ui/displayPreferences";
import { ViewPicker } from "@/shared/ui/PageViews";

const SECTIONS = [
  { id: "appearance", label: "Apparence" },
  { id: "display", label: "Affichage" },
  { id: "interview", label: "Entretien" },
] as const;

const DARK_SCHEME = "(prefers-color-scheme: dark)";

function subscribeToColorScheme(onChange: () => void) {
  const scheme = window.matchMedia?.(DARK_SCHEME);
  scheme?.addEventListener("change", onChange);
  return () => scheme?.removeEventListener("change", onChange);
}

function systemTheme() {
  const scheme = window.matchMedia?.(DARK_SCHEME);
  return scheme ? (scheme.matches ? "sombre" : "clair") : null;
}

export default function SettingsPage() {
  const preferences = useDisplayPreferences();
  const currentSystemTheme = useSyncExternalStore(subscribeToColorScheme, systemTheme, () => null);
  const [section, setSection] = useState<(typeof SECTIONS)[number]["id"]>("display");
  const sectionTitle = SECTIONS.find(({ id }) => id === section)?.label;

  return (
    <div className="container compact settings-page">
      <header className="workspace-toolbar">
        <h1>Paramètres</h1>
      </header>
      <ViewPicker label="Section des paramètres" options={SECTIONS} value={section} onChange={setSection} />
      <section className="card settings-panel" aria-labelledby="settings-title">
        <div className="workspace-toolbar">
          <h2 id="settings-title">{sectionTitle}</h2>
        </div>
        <p className="muted">Les modifications s’appliquent immédiatement dans ce navigateur.</p>
        {section === "appearance" && (
          <div className="settings-grid">
            <label>
              <span>Thème</span>
              <select
                value={preferences.theme}
                aria-describedby="theme-explanation"
                onChange={(event) => {
                  const theme = event.target.value;
                  if (theme === "light" || theme === "dark" || theme === "system") {
                    updateDisplayPreferences({ theme });
                  }
                }}
              >
                <option value="system">Système</option>
                <option value="light">Clair</option>
                <option value="dark">Noir et bleu azur</option>
              </select>
            </label>
            <p id="theme-explanation" className="muted theme-explanation" role="status">
              {preferences.theme === "system"
                ? `Suit automatiquement le thème de votre appareil.${currentSystemTheme ? ` Thème actuel : ${currentSystemTheme}.` : ""}`
                : `Le thème ${preferences.theme === "dark" ? "noir et bleu azur" : "clair"} reste activé même si le thème de votre appareil change.`}
            </p>
            <figure className="theme-preview">
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <figcaption>Palette active</figcaption>
            </figure>
          </div>
        )}
        {section === "display" && <div className="settings-grid">
          <label>
            <span>Espacement</span>
            <select
              value={preferences.density}
              onChange={(event) => updateDisplayPreferences({
                density: event.target.value === "comfortable" ? "comfortable" : "compact",
              })}
            >
              <option value="compact">Compact</option>
              <option value="comfortable">Confortable</option>
            </select>
          </label>
          <label>
            <span>Offres et historique</span>
            <select
              value={preferences.listLayout}
              onChange={(event) => updateDisplayPreferences({
                listLayout: event.target.value === "cards" ? "cards" : "list",
              })}
            >
              <option value="list">Liste</option>
              <option value="cards">Cartes</option>
            </select>
          </label>
          <label>
            <span>Navigation entre les sections</span>
            <select
              value={preferences.sectionNavigation}
              onChange={(event) => {
                const mode = event.target.value;
                if (mode === "auto" || mode === "buttons" || mode === "select") {
                  updateDisplayPreferences({ sectionNavigation: mode });
                }
              }}
            >
              <option value="auto">Automatique</option>
              <option value="select">Menu déroulant</option>
              <option value="buttons">Boutons</option>
            </select>
          </label>
          <label>
            <span>Barre latérale sur ordinateur</span>
            <select
              value={preferences.sidebar}
              onChange={(event) => updateDisplayPreferences({
                sidebar: event.target.value === "collapsed" ? "collapsed" : "expanded",
              })}
            >
              <option value="expanded">Développée</option>
              <option value="collapsed">Réduite</option>
            </select>
          </label>
        </div>}
        {section === "interview" && (
          <div className="settings-grid">
            <label>
              <span>Langue par défaut de l’entretien</span>
              <select
                value={preferences.interviewLanguage}
                onChange={(event) => updateDisplayPreferences({
                  interviewLanguage: event.target.value === "en" ? "en" : "fr",
                })}
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>
        )}
        <div><button type="button" onClick={resetDisplayPreferences}>Rétablir les valeurs par défaut</button></div>
      </section>
    </div>
  );
}
