"use client";

import { useEffect, useState } from "react";

import { formatCost, formatNumber } from "@/features/usage/formatUsage";
import { UsageJournal } from "@/features/usage/UsageJournal";
import { UsageOverview } from "@/features/usage/UsageOverview";
import {
  getUsageDashboard,
  getUsageRequests,
  type UsageDashboard,
  type UsageRequest,
} from "@/shared/api/usage";
import { PageSlice, ViewPicker } from "@/shared/ui/PageViews";
import { InlineMessage } from "@/shared/ui/PageState";

const VIEWS = [
  { id: "overview", label: "Aperçu" },
  { id: "charts", label: "Tendances" },
  { id: "requests", label: "Requêtes" },
  { id: "models", label: "Modèles" },
] as const;

const CHARTS = [
  { id: "requests", label: "Requêtes" },
  { id: "tokens", label: "Tokens" },
  { id: "cost", label: "Coût estimé" },
  { id: "failures", label: "Échecs" },
] as const;

const RANGES = [
  { label: "24 h", days: 1 },
  { label: "7 jours", days: 7 },
  { label: "30 jours", days: 30 },
  { label: "Tout", days: 0 },
];

const RECENT_LIMIT = 25;

function Sparkline({ points, color, label }: { points: number[]; color: string; label: string }) {
  const max = Math.max(...points);
  const width = 560;
  const height = 150;
  if (max <= 0) {
    return <p className="item-meta">Aucune valeur positive sur la période.</p>;
  }
  if (points.length < 2) {
    return <p className="item-meta">Une seule période avec des données. La courbe nécessite deux points.</p>;
  }
  const step = width / (points.length - 1);
  const path = points
    .map((value, index) => `${index === 0 ? "M" : "L"}${index * step},${height - (value / max) * height}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label={label}>
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Bars({ points }: { points: { label: string; input: number; output: number }[] }) {
  if (points.length === 0) return <p className="item-meta">Aucune donnée sur la période.</p>;
  const max = Math.max(...points.map((point) => point.input + point.output), 1);
  return (
    <div className="bars">
      {points.map((point, index) => (
        <div className="bar-column" key={point.label} title={`${point.label} · ${point.input} entrée / ${point.output} sortie`}>
          <div className="bar-stack" style={{ height: `${((point.input + point.output) / max) * 100}%` }}>
            <div className="bar-output" style={{ flex: point.output || 0 }} />
            <div className="bar-input" style={{ flex: point.input || 0 }} />
          </div>
          <span className="bar-label" aria-hidden="true">
            {index % Math.ceil(points.length / 5) === 0 ? point.label.slice(5) : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<UsageDashboard | null>(null);
  const [error, setError] = useState("");
  const [requestsError, setRequestsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [requests, setRequests] = useState<UsageRequest[]>([]);
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("overview");
  const [chart, setChart] = useState<(typeof CHARTS)[number]["id"]>("requests");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setRequestsError("");
    void Promise.allSettled([
      getUsageDashboard(days, controller.signal),
      getUsageRequests(days, RECENT_LIMIT, controller.signal),
    ]).then(([dashboard, journal]) => {
      if (controller.signal.aborted) return;
      setData(dashboard.status === "fulfilled" ? dashboard.value : null);
      setRequests(journal.status === "fulfilled" ? journal.value : []);
      setUpdatedAt(dashboard.status === "fulfilled" ? new Date() : null);
      if (dashboard.status === "rejected") setError("Impossible de charger les statistiques d’usage.");
      if (journal.status === "rejected") setRequestsError("Impossible de charger les requêtes récentes.");
      setLoading(false);
    });
    return () => controller.abort();
  }, [days, refresh]);

  const series = data?.series ?? [];
  const points = series.map((point) => ({
    label: point.bucket,
    input: point.input_tokens,
    output: point.output_tokens,
  }));

  return (
    <div className="container wide compact">
      <header className="workspace-header">
        <div className="workspace-heading">
          <h1>Usage de l’IA</h1>
          <ViewPicker label="Vue des statistiques" options={VIEWS} value={view} onChange={setView} />
          <div className="row" role="group" aria-label="Période">
            {RANGES.map((range) => (
              <button
                key={range.days}
                className={days === range.days ? "primary" : ""}
                aria-pressed={days === range.days}
                onClick={() => setDays(range.days)}
              >
                {range.label}
              </button>
            ))}
          </div>
          <button type="button" disabled={loading} onClick={() => setRefresh((current) => current + 1)}>
            Actualiser
          </button>
        </div>
        {!loading && updatedAt && (
          <span className="item-meta">Mis à jour à {updatedAt.toLocaleTimeString("fr-FR")}</span>
        )}
        {!loading && error && <InlineMessage tone="error">{error}</InlineMessage>}
      </header>

      {loading && <InlineMessage>Chargement des statistiques…</InlineMessage>}

      {!loading && (
        <>
          {view === "overview" && data && <UsageOverview data={data} />}

          {view === "charts" && data && (series.length === 0 ? (
            <section className="card">
              <p className="muted">Aucun appel enregistré sur cette période. Lancez un entretien ou analysez un CV.</p>
            </section>
          ) : (
            <section className="card usage-chart">
              <ViewPicker label="Graphique affiché" options={CHARTS} value={chart} onChange={setChart} />
              {chart === "requests" && <div>
                <h2>Requêtes dans le temps</h2>
                <Sparkline points={series.map((point) => point.requests)} color="var(--green)" label="Évolution des requêtes suivies" />
              </div>}
              {chart === "tokens" && <div>
                <h2>Tokens par période</h2>
                <p className="item-meta">
                  <span className="legend legend-input" /> entrée · <span className="legend legend-output" /> sortie
                </p>
                <Bars points={points} />
              </div>}
              {chart === "cost" && <div>
                <h2>Coût estimé dans le temps</h2>
                <Sparkline points={series.map((point) => point.estimated_cost)} color="var(--amber)" label="Évolution du coût estimé" />
              </div>}
              {chart === "failures" && <div>
                <h2>Échecs dans le temps</h2>
                {series.every((point) => point.failures !== undefined) ? (
                  <Sparkline points={series.map((point) => point.failures ?? 0)} color="var(--amber)" label="Évolution du nombre d’échecs" />
                ) : (
                  <InlineMessage>Cette tendance nécessite la nouvelle version du serveur.</InlineMessage>
                )}
              </div>}
            </section>
          ))}

          {view === "requests" && <UsageJournal requests={requests} limit={RECENT_LIMIT} error={requestsError} />}

          {view === "models" && data && <section className="card">
            <h2>Par modèle</h2>
            {data.by_model.length === 0 ? (
              <p className="muted">Aucun modèle utilisé sur la période.</p>
            ) : (
              <PageSlice items={data.by_model} size={5} label="Pages des modèles">{(visible) => (
              <ul className="list">
                {visible.map((model) => (
                  <li key={model.model}>
                    <div className="row between">
                      <strong>{model.model}</strong>
                      <span className="badge">{model.provider}</span>
                    </div>
                    <span className="item-meta">
                      {formatNumber(model.requests)} requêtes · {formatNumber(model.tokens)} tokens ·{" "}
                      {formatCost(model.estimated_cost)}
                    </span>
                  </li>
                ))}
              </ul>
              )}</PageSlice>
            )}
          </section>}
        </>
      )}
    </div>
  );
}
