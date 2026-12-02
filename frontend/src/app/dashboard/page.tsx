"use client";

import { useEffect, useState } from "react";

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
] as const;

const RANGES = [
  { label: "Aujourd’hui", days: 1 },
  { label: "7 jours", days: 7 },
  { label: "30 jours", days: 30 },
  { label: "Tout", days: 0 },
];

function formatNumber(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("fr-FR").format(value);
}

function formatCost(value: number | null): string {
  if (value === null) return "—";
  return `${value.toFixed(4)} $`;
}

function formatPercent(value: number | null): string {
  if (value === null) return "—";
  return `${(value * 100).toFixed(1)} %`;
}

function Sparkline({ points, color }: { points: number[]; color: string }) {
  if (points.length < 2) {
    return <p className="item-meta">Pas assez de données pour tracer une courbe.</p>;
  }
  const max = Math.max(...points, 1);
  const width = 560;
  const height = 150;
  if (max === 0) {
    return <p className="item-meta">Aucune valeur ? afficher sur la p?riode.</p>;
  }
  const step = width / (points.length - 1);
  const path = points
    .map((value, index) => `${index === 0 ? "M" : "L"}${index * step},${height - (value / max) * height}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label="Évolution">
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
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [requests, setRequests] = useState<UsageRequest[]>([]);
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("overview");
  const [chart, setChart] = useState<(typeof CHARTS)[number]["id"]>("requests");

  useEffect(() => {
    setLoading(true);
    setError("");
    void Promise.all([getUsageDashboard(days), getUsageRequests(days, 25)])
      .then(([loaded, recent]) => {
        setData(loaded);
        setRequests(recent);
        setUpdatedAt(new Date());
      })
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Chargement impossible."),
      )
      .finally(() => setLoading(false));
  }, [days]);

  const totals = data?.totals;
  const series = data?.series ?? [];
  const points = series.map((point) => ({
    label: point.bucket,
    input: point.input_tokens,
    output: point.output_tokens,
  }));

  return (
    <div className="container wide compact">
      <section className="card">
        <div className="interview-head">
          <div>
            <h1>Usage de l’IA</h1>
          </div>
          <div className="stack">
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
            <span className="item-meta">
              {updatedAt ? `Mis à jour à ${updatedAt.toLocaleTimeString("fr-FR")}` : "Chargement…"}
            </span>
          </div>
        </div>
        <div className="workspace-toolbar" style={{ marginTop: 12 }}>
          <ViewPicker label="Vue des statistiques" options={VIEWS} value={view} onChange={setView} />
        </div>
        {error && <InlineMessage tone="error">{error}</InlineMessage>}
      </section>

      {loading && !data && <InlineMessage>Chargement des statistiques…</InlineMessage>}

      {data && (
        <>
          {view === "overview" && <section className="card">
            <h2>Indicateurs</h2>
            <dl className="kpi-list">
              <div className="kpi-row">
                <dt>Requêtes</dt>
                <dd>{formatNumber(totals?.requests ?? 0)}</dd>
                <span className="item-meta">Appels envoyés au fournisseur</span>
              </div>
              <div className="kpi-row">
                <dt>Tokens</dt>
                <dd>{formatNumber((totals?.input_tokens ?? 0) + (totals?.output_tokens ?? 0))}</dd>
                <span className="item-meta">
                  {formatNumber(totals?.input_tokens ?? 0)} entrée ·{" "}
                  {formatNumber(totals?.output_tokens ?? 0)} sortie
                </span>
              </div>
              <div className="kpi-row">
                <dt>Coût estimé</dt>
                <dd>{formatCost(totals?.estimated_cost ?? 0)}</dd>
                <span className="item-meta">Grille {data.price_schedule_version} — estimation</span>
              </div>
              <div className="kpi-row">
                <dt>Latence moyenne</dt>
                <dd>
                  {totals?.average_latency_ms === null || totals?.average_latency_ms === undefined
                    ? "—"
                    : `${formatNumber(totals.average_latency_ms)} ms`}
                </dd>
                <span className="item-meta">Mesurée quand le fournisseur répond</span>
              </div>
              <div className="kpi-row">
                <dt>Taux de succès</dt>
                <dd>{formatPercent(totals?.success_rate ?? null)}</dd>
                <span className="item-meta">{formatNumber(totals?.failures ?? 0)} échec(s)</span>
              </div>
            </dl>
          </section>}

          {view === "charts" && (series.length === 0 ? (
            <section className="card">
              <p className="muted">Aucun appel enregistré sur cette période. Lancez un entretien ou analysez un CV.</p>
            </section>
          ) : (
            <section className="card usage-chart">
              <ViewPicker label="Graphique affiché" options={CHARTS} value={chart} onChange={setChart} />
              {chart === "requests" && <div>
                <h2>Requêtes dans le temps</h2>
                <Sparkline points={series.map((point) => point.requests)} color="var(--green)" />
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
                <Sparkline points={series.map((point) => point.estimated_cost)} color="var(--amber)" />
              </div>}
            </section>
          ))}

          {view === "requests" && <section className="card">
            <h2>Requêtes récentes</h2>
            {requests.length === 0 ? (
              <InlineMessage>Aucune requête sur la période.</InlineMessage>
            ) : (
              <PageSlice key={days} items={requests} size={5} label="Pages des requêtes">
                {(visible) => (
                  <ul className="request-list">
                    {visible.map((request, position) => (
                      <li key={`${request.created_at}-${position}`}>
                        <details className="recap">
                          <summary>
                            {request.task} · {new Date(request.created_at).toLocaleString("fr-FR")}{" "}
                            <span className={`badge${request.status === "ok" ? "" : " badge-error"}`}>
                              {request.status === "ok" ? "Succès" : "Échec"}
                            </span>
                          </summary>
                          <dl className="recap-list">
                            <div><dt>Modèle</dt><dd>{request.model_name}</dd></div>
                            <div><dt>Entrée</dt><dd>{formatNumber(request.input_tokens)}</dd></div>
                            <div><dt>Sortie</dt><dd>{formatNumber(request.output_tokens)}</dd></div>
                            <div><dt>Latence</dt><dd>{request.latency_ms === null ? "—" : `${formatNumber(request.latency_ms)} ms`}</dd></div>
                            <div><dt>Coût estimé</dt><dd>{formatCost(request.estimated_cost)}</dd></div>
                          </dl>
                        </details>
                      </li>
                    ))}
                  </ul>
                )}
              </PageSlice>
            )}
          </section>}

          {view === "models" && <section className="card">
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
