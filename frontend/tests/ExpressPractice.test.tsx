import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import HistoryPage from "@/app/history/page";
import HomePage from "@/app/page";

const route = vi.hoisted(() => ({ search: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(route.search),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  route.search = "";
});

it("practises and compares the same question across saved attempts without fetching anything", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  const page = render(<HomePage />);
  expect(screen.getByRole("link", { name: "Pratiquer une question" })).toHaveAttribute("href", "/?mode=express");
  expect(fetchMock).not.toHaveBeenCalled();

  route.search = "mode=express";
  page.rerender(<HomePage />);
  await user.selectOptions(screen.getByLabelText("Type de question"), "behavioral");
  await user.click(screen.getByRole("button", { name: "Commencer" }));
  const question = "Décrivez une situation où vous avez géré un conflit dans une équipe.";
  expect(screen.getByRole("heading", { name: question })).toBeVisible();

  await user.type(screen.getByLabelText("Votre réponse"), "J’ai réuni les deux personnes.");
  await user.click(screen.getByRole("button", { name: "Relire ma réponse" }));
  await user.click(screen.getByRole("checkbox", { name: "Je décris les actions que j’ai menées." }));
  await user.click(screen.getByRole("button", { name: "Enregistrer dans ce navigateur" }));
  expect(screen.getByText("Tentative enregistrée. Retrouvez-la dans Mes tentatives.")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Retenter cette question" }));
  expect(screen.getByRole("heading", { name: question })).toBeVisible();
  await user.type(screen.getByLabelText("Votre réponse"), "J’ai réuni les deux personnes et elles ont convenu d’un planning commun.");
  await user.click(screen.getByRole("button", { name: "Relire ma réponse" }));
  await user.click(screen.getByRole("checkbox", { name: "Je décris les actions que j’ai menées." }));
  await user.click(screen.getByRole("checkbox", { name: "J’explique le résultat ou ce que j’ai appris." }));
  await user.click(screen.getByRole("button", { name: "Enregistrer dans ce navigateur" }));
  page.unmount();

  render(<HistoryPage />);
  expect(screen.getByRole("heading", { name: "Tentatives express" })).toBeVisible();
  expect(screen.getByText("J’ai réuni les deux personnes.")).toBeVisible();
  expect(screen.getByText("J’ai réuni les deux personnes et elles ont convenu d’un planning commun.")).toBeVisible();
  const result = within(screen.getByRole("row", { name: /J’explique le résultat/ }));
  expect(result.getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["—", "Oui"]);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("keeps the answer editable after the optional timer reaches zero", () => {
  vi.useFakeTimers();
  route.search = "mode=express";
  render(<HomePage />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Chrono de 2 minutes" }));
  fireEvent.click(screen.getByRole("button", { name: "Commencer" }));
  expect(screen.getByRole("timer")).toHaveTextContent("2:00");

  act(() => vi.advanceTimersByTime(120_000));
  expect(screen.getByRole("status")).toHaveTextContent("Temps écoulé");
  fireEvent.change(screen.getByLabelText("Votre réponse"), { target: { value: "Texte encore modifiable." } });
  expect(screen.getByRole("button", { name: "Relire ma réponse" })).toBeEnabled();
});

it("practises one question at 90, 30 and 10 seconds and compares the retained points locally", () => {
  vi.useFakeTimers();
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  route.search = "mode=express";
  render(<HomePage />);
  const question = "Parlez-moi d'un projet dont vous êtes fier ou fière.";
  fireEvent.click(screen.getByRole("button", { name: "Même réponse, trois durées" }));

  const rounds = [
    { seconds: 90, clock: "1:30", text: "Le service était lent. J’ai repris la requête et réduit son temps.", result: true },
    { seconds: 30, clock: "0:30", text: "J’ai optimisé la requête lente.", result: false },
    { seconds: 10, clock: "0:10", text: "J’ai accéléré la requête.", result: true },
  ];

  for (const { seconds, clock, text, result } of rounds) {
    expect(screen.getByText(question)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: `Démarrer les ${seconds} secondes` }));
    expect(screen.getByRole("timer")).toHaveTextContent(clock);
    act(() => vi.advanceTimersByTime(seconds * 1000));
    expect(screen.getByRole("status")).toHaveTextContent("Temps écoulé");
    expect(screen.getByRole("button", { name: "Garder cette version" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Votre réponse ou vos mots clés"), { target: { value: text } });
    if (result) fireEvent.click(screen.getByRole("checkbox", { name: "Le résultat ou la leçon tirée" }));
    fireEvent.click(screen.getByRole("button", { name: "Garder cette version" }));
  }

  expect(screen.getByRole("heading", { name: "Vos trois versions" })).toHaveFocus();
  for (const { text } of rounds) expect(screen.getByText(text)).toBeVisible();
  const keptResult = within(screen.getByRole("row", { name: /Le résultat ou la leçon tirée/ }));
  expect(keptResult.getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["Oui", "—", "Oui"]);
  expect(fetchMock).not.toHaveBeenCalled();
});
