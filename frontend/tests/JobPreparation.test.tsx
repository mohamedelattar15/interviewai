import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import JobPage from "@/app/job/page";
import HomePage from "@/app/page";
import type { JobDescriptionSummary, Profile } from "@/shared/api/candidate";

const route = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(route.search),
}));

const offer: JobDescriptionSummary = {
  id: "offer-1",
  title: "Développeur backend",
  company: "Exemple",
  description_text: "Backend Python et connaissances PostgreSQL.",
  is_active: true,
  is_favorite: false,
  analysis: {
    required_skills: ["Python"],
    preferred_skills: ["python", "PostgreSQL"],
    responsibilities: [],
    required_experience: "",
    education: "",
    keywords: [],
  },
  created_at: "2026-11-01T10:00:00Z",
};

const profile: Profile = {
  id: "profile",
  headline: null,
  skills: [],
  experience: [{ role: "Développeur", organization: "Studio", summary: "J’ai écrit un service Python." }],
  education: [],
  projects: [],
  updated_at: null,
};

function mockReadOnlyApi(offers: JobDescriptionSummary[]) {
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
    if (options?.method && options.method !== "GET") throw new Error("Expected a read-only request.");
    if (url.endsWith("/job-descriptions")) return Response.json(offers);
    if (url.endsWith("/profile")) return Response.json(profile);
    throw new Error(`Unexpected API path: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  route.search = "";
  vi.unstubAllGlobals();
});

it("remembers the selected profile example and opens the matching express exercise", async () => {
  const fetchMock = mockReadOnlyApi([offer]);
  const user = userEvent.setup();
  const page = render(<JobPage />);
  const link = await screen.findByRole("link", { name: "Préparer cette offre" });
  expect(link).toHaveAttribute("href", "/job?prepare=offer-1");
  route.search = "prepare=offer-1";
  page.rerender(<JobPage />);

  const examples = await screen.findByRole("combobox", { name: "Exemple pour Python" });
  expect(screen.getAllByRole("combobox", { name: /Exemple pour Python/i })).toHaveLength(1);
  const example = await within(examples).findByRole("option", { name: "Expérience · Développeur · Studio" });
  await user.selectOptions(examples, example);
  expect(screen.getByText("J’ai écrit un service Python.")).toBeVisible();

  page.unmount();
  const reopened = render(<JobPage />);
  const practice = await screen.findByRole("region", { name: "Prochain exercice" });
  expect(await within(practice).findByText("J’ai écrit un service Python.")).toBeVisible();
  const href = within(practice).getByRole("link", { name: "Lancer l’exercice" }).getAttribute("href");
  expect(href).toBeTruthy();
  const callsBeforeExercise = fetchMock.mock.calls.length;

  reopened.unmount();
  route.search = new URL(href!, "http://localhost").search;
  render(<HomePage />);
  expect(screen.getByText(/vous avez utilisé cette compétence : Python/)).toBeVisible();
  expect(screen.getByRole("link", { name: "Retour à la préparation" })).toHaveAttribute("href", "/job?prepare=offer-1");
  expect(fetchMock.mock.calls.length).toBe(callsBeforeExercise);
  expect(fetchMock.mock.calls.every(([url]) => url.endsWith("/job-descriptions") || url.endsWith("/profile"))).toBe(true);
});

it("lets an unanalyzed offer use a manually entered skill without running analysis", async () => {
  const fetchMock = mockReadOnlyApi([{ ...offer, analysis: null }]);
  const user = userEvent.setup();
  route.search = "prepare=offer-1";
  render(<JobPage />);

  await user.type(await screen.findByLabelText("Compétence à ajouter"), "Docker");
  await user.click(screen.getByRole("button", { name: "Ajouter", exact: true }));
  expect(screen.getByRole("combobox", { name: "Compétence à pratiquer" })).toHaveValue("docker");
  expect(screen.getByRole("link", { name: "Lancer l’exercice" }).getAttribute("href")).toContain("Docker");
  expect(fetchMock.mock.calls.every(([url]) => url.endsWith("/job-descriptions") || url.endsWith("/profile"))).toBe(true);
});

it("fetches only on the explicit action, then saves the reviewed text and source link", async () => {
  const url = "https://careers.example.org/job";
  const description = "Une annonce publique test pour un développeur.";
  const fetchMock = vi.fn(async (path: string, options?: RequestInit) => {
    if (path.endsWith("/job-descriptions/import")) {
      expect(JSON.parse(String(options?.body))).toEqual({ url });
      return Response.json({ title: "Poste récupéré", description_text: description, truncated: false });
    }
    if (path.endsWith("/job-descriptions") && options?.method === "POST") {
      const payload = JSON.parse(String(options.body));
      expect(payload).toEqual({
        title: "Poste récupéré",
        company: null,
        description_text: `${description} Vérifiée.`,
        source_url: url,
      });
      return Response.json({ ...offer, ...payload });
    }
    if (path.endsWith("/job-descriptions")) return Response.json([]);
    throw new Error(`Unexpected API path: ${path}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<JobPage />);
  await user.click(screen.getByRole("button", { name: "Ajouter une offre" }));
  await user.type(screen.getByLabelText("Lien de l’annonce"), url);
  const paidCalls = () => fetchMock.mock.calls.filter(([path]) => path.endsWith("/import")).length;
  expect(paidCalls()).toBe(0);
  await user.click(screen.getByRole("button", { name: "Récupérer avec DeepSeek" }));
  expect(await screen.findByDisplayValue(description)).toBeVisible();
  expect(screen.getByLabelText("Intitulé du poste")).toHaveValue("Poste récupéré");
  expect(paidCalls()).toBe(1);
  await user.type(screen.getByLabelText("Description", { exact: true }), " Vérifiée.");
  await user.click(screen.getByRole("button", { name: "Enregistrer l’offre" }));
  expect(await screen.findByRole("link", { name: "Annonce d’origine" })).toHaveAttribute("href", url);
  expect(paidCalls()).toBe(1);
});

it("keeps a pasted description while making the recovered text available for review", async () => {
  const fetched = "Texte récupéré depuis la page publique.";
  vi.stubGlobal("fetch", vi.fn(async (path: string) => path.endsWith("/import")
    ? Response.json({ title: "", description_text: fetched, truncated: false })
    : Response.json([])));
  const user = userEvent.setup();
  render(<JobPage />);
  await user.click(screen.getByRole("button", { name: "Ajouter une offre" }));
  await user.type(screen.getByLabelText("Lien de l’annonce"), "https://careers.example.org/job");
  const description = screen.getByLabelText("Description", { exact: true });
  await user.type(description, "Description déjà saisie et corrigée.");
  await user.click(screen.getByRole("button", { name: "Récupérer avec DeepSeek" }));
  await user.click(await screen.findByText("Voir la description récupérée"));
  expect(description).toHaveValue("Description déjà saisie et corrigée.");
  expect(screen.getByLabelText("Description récupérée")).toHaveValue(fetched);
  await user.click(screen.getByRole("button", { name: "Utiliser cette description" }));
  expect(description).toHaveValue(fetched);
});
