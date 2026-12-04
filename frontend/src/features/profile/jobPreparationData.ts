import type { JobAnalysis, Profile } from "@/shared/api/candidate";

export interface JobPreparationDraft {
  skills: string[];
  examples: Record<string, string>;
  nextSkill?: string;
}

export const EMPTY_PREPARATION: JobPreparationDraft = { skills: [], examples: {} };
const STORAGE_PREFIX = "interviewai.job-preparation.";

export function skillKey(skill: string) {
  return skill.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("fr-FR");
}

export function preparationSkills(analysis: JobAnalysis | null, manualSkills: string[]) {
  const entries = [
    { labels: analysis?.required_skills ?? [], category: "Requise" },
    { labels: analysis?.preferred_skills ?? [], category: "Souhaitée" },
    { labels: manualSkills, category: "Ajout manuel" },
  ];
  const skills = new Map<string, { key: string; label: string; category: string }>();
  for (const { labels, category } of entries) {
    for (const value of labels) {
      const label = value.trim().replace(/\s+/g, " ");
      const key = skillKey(label);
      if (label && !skills.has(key)) skills.set(key, { key, label, category });
    }
  }
  return Array.from(skills.values());
}

export function profileExamples(profile: Profile | null) {
  if (!profile) return [];
  const experiences = profile.experience.map((item) => ({ ...item, title: item.role, kind: "Expérience" }));
  const projects = (profile.projects ?? []).map((item) => ({
    ...item,
    title: item.name,
    kind: item.kind === "publication" ? "Publication" : "Projet",
  }));
  const examples = new Map<string, { id: string; label: string; summary: string }>();
  for (const { kind, title, organization, period, summary } of [...experiences, ...projects]) {
    const id = JSON.stringify([kind, title, organization ?? "", period ?? ""]);
    const label = [title, organization, period].filter(Boolean).join(" · ");
    if (title.trim() && !examples.has(id)) examples.set(id, { id, label: `${kind} · ${label}`, summary: summary ?? "" });
  }
  return Array.from(examples.values());
}

export function readJobPreparation(jobId: string): JobPreparationDraft {
  const stored = localStorage.getItem(`${STORAGE_PREFIX}${jobId}`);
  if (!stored) return EMPTY_PREPARATION;
  try {
    const saved = JSON.parse(stored) as Partial<JobPreparationDraft> | null;
    const skills = Array.isArray(saved?.skills) ? saved.skills.filter((label) => typeof label === "string") : [];
    const examples = saved?.examples && !Array.isArray(saved.examples) && typeof saved.examples === "object"
      ? Object.fromEntries(Object.entries(saved.examples).filter(([, value]) => typeof value === "string"))
      : {};
    return { skills, examples, nextSkill: typeof saved?.nextSkill === "string" ? saved.nextSkill : undefined };
  } catch {
    return EMPTY_PREPARATION;
  }
}

export function saveJobPreparation(jobId: string, draft: JobPreparationDraft) {
  localStorage.setItem(`${STORAGE_PREFIX}${jobId}`, JSON.stringify(draft));
}
