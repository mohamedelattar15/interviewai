import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";

import SettingsPage from "@/app/settings/page";
import { DISPLAY_STORAGE_KEY } from "@/shared/ui/displayPreferenceKey";
import { ListLayoutPicker, ViewPicker } from "@/shared/ui/PageViews";
import { useDisplayPreferences } from "@/shared/ui/displayPreferences";

function Controls() {
  const [view, setView] = useState("overview");
  const { listLayout, theme, interviewLanguage } = useDisplayPreferences();
  return (
    <>
      <ViewPicker
        label="Vue de test"
        options={[{ id: "overview", label: "Aperçu" }, { id: "detail", label: "Détail" }]}
        value={view}
        onChange={setView}
      />
      <ListLayoutPicker value={listLayout} />
      <p>{view}</p>
      <output aria-label="Préférences enregistrées">{theme} · {interviewLanguage}</output>
    </>
  );
}

afterEach(() => {
  cleanup();
  localStorage.removeItem(DISPLAY_STORAGE_KEY);
});

it("applies saved settings to the section navigation and list selector", async () => {
  const user = userEvent.setup();
  const settings = render(<SettingsPage />);
  await user.selectOptions(screen.getByLabelText("Offres et historique"), "cards");
  const sections = screen.getByRole("combobox", { name: "Section des paramètres" });
  await user.selectOptions(sections, "appearance");
  const themePicker = screen.getByRole("combobox", { name: "Thème" });
  expect(within(themePicker).getAllByRole("option").map((option) => option.textContent))
    .toEqual(["Clair", "Noir et azur"]);
  await user.selectOptions(themePicker, "dark");
  expect(screen.getByText("Noir · Blanc · Bleu azur")).toBeVisible();
  await user.selectOptions(sections, "interview");
  await user.selectOptions(screen.getByLabelText("Langue par défaut de l’entretien"), "en");
  await user.selectOptions(sections, "display");
  await user.selectOptions(screen.getByLabelText("Navigation entre les sections"), "buttons");
  settings.unmount();

  render(<Controls />);
  expect(screen.getByRole("combobox", { name: "Affichage" })).toHaveValue("cards");
  expect(screen.getByLabelText("Préférences enregistrées")).toHaveTextContent("dark · en");
  expect(screen.getByRole("button", { name: "Aperçu" })).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByRole("button", { name: "Détail" }));
  expect(screen.getByText("detail")).toBeInTheDocument();

  render(<SettingsPage />);
  await user.click(screen.getByRole("button", { name: "Rétablir les valeurs par défaut" }));
  expect(screen.getByRole("combobox", { name: "Vue de test" })).toHaveValue("detail");
  expect(screen.getByRole("combobox", { name: "Affichage" })).toHaveValue("list");
  expect(screen.getByLabelText("Préférences enregistrées")).toHaveTextContent("light · fr");
});

it("falls back to light for the former system choice and keeps the other saved preferences", () => {
  localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify({
    theme: "system",
    listLayout: "cards",
    interviewLanguage: "en",
  }));

  render(<Controls />);

  expect(screen.getByLabelText("Préférences enregistrées")).toHaveTextContent("light · en");
  expect(screen.getByRole("combobox", { name: "Affichage" })).toHaveValue("cards");
});
