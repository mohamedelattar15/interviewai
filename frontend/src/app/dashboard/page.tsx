"use client";

import { useEffect, useState } from "react";

import {
  getUsageDashboard,
  getUsageRequests,
  type UsageDashboard,
  type UsageRequest,
} from "@/shared/api/usage";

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
      {points.map((point) => (
        <div className="bar-column" key={point.label} title={`${point.label} · ${point.input} entrée / ${point.output} sortie`}>
          <div className="bar-stack" style={{ height: `${((point.input + point.output) / max) * 100}%` }}>
            <div className="bar-output" style={{ flex: point.output || 0 }} />
            <div className="bar-input" style={{ flex: point.input || 0 }} />
          </div>
          <span className="bar-label">{point.label.slice(5)}</span>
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
    <div className="container wide">
      <section className="card">
        <div className="interview-head">
          <div>
            <p className="eyebrow">Dashboard</p>
            <h1>Usage de l’IA</h1>
            <p className="intro">Suivez vos appels, vos tokens, vos coûts estimés et la fiabilité de l’API.</p>
          </div>
          <div className="stack">
            <div className="row" role="group" aria-label="Période">
              {RANGES.map((range) => (
                <button
                  key={range.days}
                  className={days === range.days ? "primary" : ""}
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
        {error && <p className="notice" role="alert">{error}</p>}
      </section>

      {loading && !data && <p className="muted">Chargement des statistiques…</p>}

      {data && (
        <>
          <section className="card">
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
          </section>

          {series.length === 0 ? (
            <section className="card">
              <p className="muted">Aucun appel enregistré sur cette période. Lancez un entretien ou analysez un CV.</p>
            </section>
          ) : (
            <section className="dashboard-grid">
              <div className="card dashboard-chart">
                <h2>Requêtes dans le temps</h2>
                <Sparkline points={series.map((point) => point.requests)} color="#15705a" />
              </div>
              <div className="card dashboard-chart">
                <h2>Tokens par période</h2>
                <p className="item-meta">
                  <span className="legend legend-input" /> entrée · <span className="legend legend-output" /> sortie
                </p>
                <Bars points={points} />
              </div>
              <div className="card dashboard-chart">
                <h2>Coût estimé dans le temps</h2>
                <Sparkline points={series.map((point) => point.estimated_cost)} color="#8a5a00" />
              </div>
            </section>
          )}

          <section className="card">
            <h2>Requêtes récentes</h2>
            {requests.length === 0 ? (
              <p className="muted">Aucune requête sur la période.</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Tâche</th>
                      <th>Modèle</th>
                      <th>Entrée</th>
                      <th>Sortie</th>
                      <th>Latence</th>
                      <th>Coût</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((request, position) => (
                      <tr key={`${request.created_at}-${position}`}>
                        <td>{new Date(request.created_at).toLocaleString("fr-FR")}</td>
                        <td>{request.task}</td>
                        <td>{request.model_name}</td>
                        <td>{formatNumber(request.input_tokens)}</td>
                        <td>{formatNumber(request.output_tokens)}</td>
                        <td>{request.latency_ms === null ? "—" : `${formatNumber(request.latency_ms)} ms`}</td>
                        <td>{formatCost(request.estimated_cost)}</td>
                        <td>
                          <span className={`badge${request.status === "ok" ? "" : " badge-error"}`}>
                            {request.status === "ok" ? "Succès" : "Échec"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <h2>Par modèle</h2>
            {data.by_model.length === 0 ? (
              <p className="muted">Aucun modèle utilisé sur la période.</p>
            ) : (
              <ul className="list">
                {data.by_model.map((model) => (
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
            )}
          </section>
        </>
      )}
    </div>
  );
}
