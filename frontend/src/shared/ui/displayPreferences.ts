"use client";

import { useSyncExternalStore } from "react";
import { DISPLAY_STORAGE_KEY } from "./displayPreferenceKey";

export type ListLayout = "list" | "cards";
export type ThemePreference = "light" | "dark";

type DisplayPreferences = {
  listLayout: ListLayout;
  density: "compact" | "comfortable";
  sectionNavigation: "auto" | "select" | "buttons";
  theme: ThemePreference;
  sidebar: "expanded" | "collapsed";
  interviewLanguage: "fr" | "en";
};

const CHANGE_EVENT = "interviewai:display";
const DEFAULTS: DisplayPreferences = {
  listLayout: "list",
  density: "compact",
  sectionNavigation: "auto",
  theme: "light",
  sidebar: "expanded",
  interviewLanguage: "fr",
};

let temporarySnapshot = "";
let storageUnavailable = false;

function getSnapshot(): string {
  if (storageUnavailable) return temporarySnapshot;
  try {
    return localStorage.getItem(DISPLAY_STORAGE_KEY) ?? "";
  } catch {
    return temporarySnapshot;
  }
}

function subscribe(onChange: () => void): () => void {
  function onStorage(event: StorageEvent) {
    if (event.key === DISPLAY_STORAGE_KEY || event.key === null) onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readPreferences(snapshot: string): DisplayPreferences {
  try {
    const saved: Partial<DisplayPreferences> | null = JSON.parse(snapshot);
    return {
      listLayout: saved?.listLayout === "cards" ? "cards" : DEFAULTS.listLayout,
      density: saved?.density === "comfortable" ? "comfortable" : DEFAULTS.density,
      sectionNavigation:
        saved?.sectionNavigation === "buttons" || saved?.sectionNavigation === "select"
          ? saved.sectionNavigation
          : DEFAULTS.sectionNavigation,
      theme: saved?.theme === "dark" ? "dark" : DEFAULTS.theme,
      sidebar: saved?.sidebar === "collapsed" ? "collapsed" : DEFAULTS.sidebar,
      interviewLanguage: saved?.interviewLanguage === "en" ? "en" : DEFAULTS.interviewLanguage,
    };
  } catch {
    return DEFAULTS;
  }
}

function writePreferences(preferences: DisplayPreferences) {
  temporarySnapshot = JSON.stringify(preferences);
  try {
    localStorage.setItem(DISPLAY_STORAGE_KEY, temporarySnapshot);
    storageUnavailable = false;
  } catch {
    // The setting still applies for this visit if browser storage is unavailable.
    storageUnavailable = true;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useDisplayPreferences(): DisplayPreferences {
  return readPreferences(useSyncExternalStore(subscribe, getSnapshot, () => ""));
}

export function getDisplayTheme(): ThemePreference {
  return readPreferences(getSnapshot()).theme;
}

export function updateDisplayPreferences(patch: Partial<DisplayPreferences>) {
  writePreferences({ ...readPreferences(getSnapshot()), ...patch });
}

export function resetDisplayPreferences() {
  writePreferences(DEFAULTS);
}
