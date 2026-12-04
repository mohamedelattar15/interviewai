const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8001/api/v1";

export interface Profile {
  id: string;
  headline: string | null;
  skills: string[];
  experience: { role: string; organization?: string | null; period?: string | null; summary?: string | null }[];
  education: { degree: string; institution?: string | null; period?: string | null }[];
  projects: {
    name: string;
    organization?: string | null;
    period?: string | null;
    summary?: string | null;
    kind?: "project" | "publication";
    reference?: string | null;
  }[];
  updated_at: string | null;
}

export interface ProfileInput {
  headline: string | null;
  skills: string[];
  experience: Profile["experience"];
  education: Profile["education"];
  projects: Profile["projects"];
}

export interface CvExtraction {
  id: string;
  cv_document_id: string;
  schema_version: string;
  review_status: "unverified" | "confirmed";
  missing_details: string[];
  extracted: {
    headline: string;
    education: { degree: string; field: string; institution: string; years: string }[];
    experience: { role: string; organization: string; years: string; highlights: string[] }[];
    skills: string[];
    projects: { name: string; summary: string; kind: "project" | "publication"; reference: string }[];
  };
  created_at: string;
}

export async function analyzeCv(id: string): Promise<CvExtraction> {
  return request(`/cv/${id}/analyze`, { method: "POST" });
}

export function confirmCvExtraction(id: string): Promise<Profile> {
  return request(`/cv/${id}/confirm`, { method: "POST" });
}

export function listCvs(): Promise<CvDocument[]> {
  return request("/cv");
}

export interface JobAnalysis {
  required_skills: string[];
  preferred_skills: string[];
  responsibilities: string[];
  required_experience: string;
  education: string;
  keywords: string[];
}

export interface JobDescription {
  id: string;
  title: string;
  company: string | null;
  description_text: string;
  source_url?: string | null;
  is_active: boolean;
  is_favorite: boolean;
  analysis: JobAnalysis | null;
  created_at: string;
}

export interface OfferComparison {
  matched_skills: { skill: string; present: boolean; evidence: string }[];
  missing_skills: { skill: string; present: boolean; evidence: string }[];
  relevant_experiences: string[];
  improvement_areas: string[];
  technical_topics: string[];
  behavioral_topics: string[];
  preparation_summary: string;
}

export type JobDescriptionSummary = JobDescription;

export type JobDescriptionInput = Pick<JobDescription, "title" | "company" | "description_text" | "source_url">;

export interface JobImportPreview {
  title: string;
  description_text: string;
  truncated: boolean;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch (cause) {
    if (cause instanceof TypeError) {
      throw new Error(`Impossible de joindre l’API (${API_URL}). Vérifiez que le backend est démarré.`);
    }
    throw cause;
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: { message?: string }; detail?: string | { msg?: string }[] }
      | null;
    if (response.status === 401) throw new Error("L’API refuse l’accès au profil. Vérifiez le mode personnel.");
    if (response.status === 422 && !body?.error?.message) throw new Error("Vérifiez les champs saisis.");
    const detail = Array.isArray(body?.detail) ? body?.detail[0]?.msg : body?.detail;
    throw new Error(body?.error?.message ?? detail ?? "La demande n’a pas abouti.");
  }
  return (await response.json()) as T;
}

export function getProfile(): Promise<Profile> {
  return request("/profile");
}

export function saveProfile(input: ProfileInput): Promise<Profile> {
  return request("/profile", { method: "PUT", body: JSON.stringify(input) });
}

export function listJobDescriptions(): Promise<JobDescriptionSummary[]> {
  return request("/job-descriptions");
}

export function createJobDescription(input: JobDescriptionInput): Promise<JobDescription> {
  return request("/job-descriptions", { method: "POST", body: JSON.stringify(input) });
}

export function importJobDescription(url: string): Promise<JobImportPreview> {
  return request("/job-descriptions/import", { method: "POST", body: JSON.stringify({ url }) });
}

export interface CvDocument {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  status: "uploaded" | "needs_manual_entry" | "extracted" | "extraction_failed";
  created_at: string;
}

export async function uploadCv(file: File): Promise<CvDocument> {
  const body = new FormData();
  body.append("file", file);
  let response: Response;
  try {
    response = await fetch(`${API_URL}/cv`, { method: "POST", body, credentials: "include" });
  } catch {
    throw new Error("Impossible de joindre l’API. Vérifiez que le backend est démarré.");
  }
  if (!response.ok) {
    if (response.status === 401) throw new Error("L’API refuse l’envoi du CV. Vérifiez le mode personnel.");
    const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(payload?.error?.message ?? "Le fichier CV est refusé.");
  }
  return (await response.json()) as CvDocument;
}

export async function deleteCv(id: string): Promise<void> {
  const response = await fetch(`${API_URL}/cv/${id}`, {
    method: "DELETE",
    credentials: "include",
    headers: { Origin: window.location.origin },
  });
  if (!response.ok) throw new Error("Suppression impossible.");
}

export async function deleteAccount(): Promise<void> {
  const response = await fetch(`${API_URL}/account`, {
    method: "DELETE",
    credentials: "include",
    headers: { Origin: window.location.origin },
  });
  if (!response.ok) throw new Error("La suppression du compte a ?chou?.");
}

export interface ConsentStatus {
  notice_version: string;
  notice_text: string;
  processing: "granted" | "declined" | null;
  history_retention: "granted" | "declined" | null;
}

export function getConsent(): Promise<ConsentStatus> {
  return request("/consent");
}

export function saveConsent(
  purpose: "processing" | "history_retention",
  decision: "granted" | "declined",
): Promise<ConsentStatus> {
  return request("/consent", { method: "POST", body: JSON.stringify({ purpose, decision }) });
}

export function updateJobDescription(
  id: string,
  input: JobDescriptionInput,
): Promise<JobDescription> {
  return request(`/job-descriptions/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

export function activateJobDescription(id: string): Promise<JobDescription> {
  return request(`/job-descriptions/${id}/activate`, { method: "POST" });
}

export async function deleteJobDescription(id: string): Promise<void> {
  const response = await fetch(`${API_URL}/job-descriptions/${id}`, {
    method: "DELETE",
    credentials: "include",
    headers: { Origin: window.location.origin },
  });
  if (!response.ok) throw new Error("Suppression impossible.");
}

export interface WritingSuggestion {
  suggestion: string;
  rationale: string;
}

export function suggestWriting(input: {
  field: "headline" | "experience" | "project" | "summary" | "skill";
  context: string;
  language: "en" | "fr" | "es" | "ar";
}): Promise<WritingSuggestion> {
  return request("/profile/suggest", { method: "POST", body: JSON.stringify(input) });
}

export function analyzeJobDescription(id: string): Promise<JobDescription> {
  return request(`/job-descriptions/${id}/analyze`, { method: "POST" });
}

export function compareJobDescription(id: string): Promise<OfferComparison> {
  return request(`/job-descriptions/${id}/comparison`);
}

export function toggleJobFavorite(id: string): Promise<JobDescription> {
  return request(`/job-descriptions/${id}/favorite`, { method: "POST" });
}
