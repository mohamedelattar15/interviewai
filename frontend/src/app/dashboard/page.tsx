"use client";

import { useEffect, useState } from "react";

import { getUsageDashboard, type UsageDashboard } from "@/shared/api/usage";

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
  const width = 280;
  const height = 64;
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

  useEffect(() => {
    setLoading(true);
    setError("");
    void getUsageDashboard(days)
      .then((loaded) => {
        setData(loaded);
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
    <div className="container">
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
          <section className="stats">
            <div className="stat">
              <div className="stat-label">Requêtes</div>
              <div className="stat-value">{formatNumber(totals?.requests ?? 0)}</div>
              <p className="item-meta">Appels envoyés au fournisseur</p>
            </div>
            <div className="stat">
              <div className="stat-label">Tokens</div>
              <div className="stat-value">
                {formatNumber((totals?.input_tokens ?? 0) + (totals?.output_tokens ?? 0))}
              </div>
              <p className="item-meta">
                {formatNumber(totals?.input_tokens ?? 0)} entrée · {formatNumber(totals?.output_tokens ?? 0)} sortie
              </p>
            </div>
            <div className="stat">
              <div className="stat-label">Coût estimé</div>
              <div className="stat-value">{formatCost(totals?.estimated_cost ?? 0)}</div>
              <p className="item-meta">Grille {data.price_schedule_version} — estimation</p>
            </div>
            <div className="stat">
              <div className="stat-label">Latence moyenne</div>
              <div className="stat-value">
                {totals?.average_latency_ms === null || totals?.average_latency_ms === undefined
                  ? "—"
                  : `${formatNumber(totals.average_latency_ms)} ms`}
              </div>
              <p className="item-meta">Mesurée quand le fournisseur répond</p>
            </div>
            <div className="stat">
              <div className="stat-label">Taux de succès</div>
              <div className="stat-value">{formatPercent(totals?.success_rate ?? null)}</div>
              <p className="item-meta">{formatNumber(totals?.failures ?? 0)} échec(s)</p>
            </div>
          </section>

          {series.length === 0 ? (
            <section className="card">
              <p className="muted">Aucun appel enregistré sur cette période. Lancez un entretien ou analysez un CV.</p>
            </section>
          ) : (
            <>
              <section className="card">
                <h2>Requêtes dans le temps</h2>
                <Sparkline points={series.map((point) => point.requests)} color="#15705a" />
              </section>
              <section className="card">
                <h2>Tokens par période</h2>
                <p className="item-meta">
                  <span className="legend legend-input" /> entrée · <span className="legend legend-output" /> sortie
                </p>
                <Bars points={points} />
              </section>
              <section className="card">
                <h2>Coût estimé dans le temps</h2>
                <Sparkline points={series.map((point) => point.estimated_cost)} color="#8a5a00" />
              </section>
            </>
          )}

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
