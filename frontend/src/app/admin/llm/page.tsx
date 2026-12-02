"use client";

import { useEffect, useState } from "react";

import { getUsageRequests, getUsageSummary, type UsageRequest, type UsageSummary } from "@/shared/api/admin";
import { PageSlice } from "@/shared/ui/PageViews";

export default function LlmObservabilityPage() {
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [requests, setRequests] = useState<UsageRequest[]>([]);
  const [days, setDays] = useState(7);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    void Promise.all([getUsageSummary(days), getUsageRequests(days)])
      .then(([loadedSummary, loadedRequests]) => {
        setSummary(loadedSummary);
        setRequests(loadedRequests);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Chargement impossible."));
  }, [days]);

  return (
    <div className="container compact">
      <section className="card">
        <p className="eyebrow">Observabilité LLM</p>
        <h1>Usage et coûts estimés</h1>
        <p className="intro">
          Métadonnées uniquement : aucun prompt, réponse, CV ni transcription n’est affiché ici.
        </p>
        <div className="row" style={{ marginTop: 16 }}>
          <label className="muted" htmlFor="days">
            Période
          </label>
          <select id="days" value={days} onChange={(event) => setDays(Number(event.target.value))}>
            {[1, 7, 30, 90].map((value) => (
              <option key={value} value={value}>
                {value} jour(s)
              </option>
            ))}
          </select>
        </div>
        {error && (
          <p className="notice" role="alert" style={{ marginTop: 16 }}>
            {error}
          </p>
        )}
        {summary && (
          <div className="stats" style={{ marginTop: 20 }}>
            <div className="stat">
              <div className="stat-value">{summary.calls}</div>
              <div className="stat-label">Appels</div>
            </div>
            <div className="stat">
              <div className="stat-value">{summary.input_tokens + summary.output_tokens}</div>
              <div className="stat-label">Tokens</div>
            </div>
            <div className="stat">
              <div className="stat-value">{summary.estimated_cost.toFixed(4)} $</div>
              <div className="stat-label">Coût estimé</div>
            </div>
            <div className="stat">
              <div className="stat-value">{summary.average_latency_ms} ms</div>
              <div className="stat-label">Latence moyenne</div>
            </div>
            <div className="stat">
              <div className="stat-value">{summary.failures}</div>
              <div className="stat-label">Échecs</div>
            </div>
          </div>
        )}
        {summary && (
          <p className="privacy-note" style={{ marginTop: 12 }}>
            Estimation selon la grille {summary.price_schedule_version}, pas une facture.
          </p>
        )}
      </section>
      {requests.length > 0 && (
        <section className="card">
          <h2>Derniers appels</h2>
          <PageSlice key={days} items={requests} size={5} label="Pages des appels">{(visible) => (
          <ul className="list">
            {visible.map((request) => (
              <li key={request.request_id}>
                <span className="row between">
                  <strong>{request.task}</strong>
                  <span className="badge">{request.status}</span>
                </span>
                <span className="muted">
                  {new Date(request.created_at).toLocaleString("fr-FR")} · {request.model_name} ·{" "}
                  {request.latency_ms ?? "?"} ms
                  {request.error_code ? ` · ${request.error_code}` : ""}
                </span>
              </li>
            ))}
          </ul>
          )}</PageSlice>
        </section>
      )}
    </div>
  );
}
