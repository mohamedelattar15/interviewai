const numberFormat = new Intl.NumberFormat("fr-FR");
const costFormat = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 6,
});
const percentFormat = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 1,
});

const taskLabels: Record<string, string> = {
  plan: "Préparation de l’entretien",
  decide: "Choix des questions",
  evaluate: "Évaluation des réponses",
  report: "Rapport d’entretien",
  extract_cv: "Extraction du CV",
  analyze_job: "Analyse d’offre",
  writing: "Aide à la rédaction",
};

export function formatNumber(value: number | null): string {
  return value === null ? "—" : numberFormat.format(value);
}

export function formatCost(value: number | null): string {
  return value === null ? "—" : costFormat.format(value);
}

export function formatPercent(value: number | null): string {
  return value === null ? "—" : percentFormat.format(value);
}

export function formatLatency(value: number | null): string {
  return value === null ? "—" : `${formatNumber(value)} ms`;
}

export function taskLabel(task: string): string {
  return Object.hasOwn(taskLabels, task) ? taskLabels[task] : task;
}
