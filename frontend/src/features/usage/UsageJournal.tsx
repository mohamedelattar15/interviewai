import { useState } from "react";

import type { UsageRequest } from "@/shared/api/usage";
import { ViewPicker, PageSlice } from "@/shared/ui/PageViews";
import { InlineMessage } from "@/shared/ui/PageState";

import { formatCost, formatLatency, formatNumber, taskLabel } from "./formatUsage";

const STATUSES = [
  { id: "all", label: "Tous les statuts" },
  { id: "ok", label: "Succès" },
  { id: "failed", label: "Échecs" },
] as const;

export function UsageJournal({ requests, limit, error }: {
  requests: UsageRequest[];
  limit: number;
  error: string;
}) {
  const [status, setStatus] = useState<(typeof STATUSES)[number]["id"]>("all");
  const filtered = requests.filter((request) =>
    status === "all" || status === (request.status === "ok" ? "ok" : "failed"),
  );

  return (
    <section className="card">
      <div className="workspace-toolbar">
        <h2>Requêtes récentes</h2>
        {requests.length > 0 && (
          <ViewPicker label="Statut" options={STATUSES} value={status} onChange={setStatus} />
        )}
      </div>
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {!error && requests.length === 0 && <InlineMessage>Aucune requête sur la période.</InlineMessage>}
      {requests.length > 0 && (
        <p className="item-meta usage-request-count">
          {formatNumber(filtered.length)} sur {formatNumber(requests.length)} requêtes récentes
          {requests.length === limit && " · limite du journal"}
        </p>
      )}
      {requests.length > 0 && filtered.length === 0 && <InlineMessage>Aucune requête avec ce statut.</InlineMessage>}
      {filtered.length > 0 && (
        <PageSlice key={status} items={filtered} size={5} label="Pages des requêtes">
          {(visible) => (
            <ul className="request-list">
              {visible.map((request, position) => (
                <li key={`${request.created_at}-${position}`}>
                  <details className="recap">
                    <summary>
                      {taskLabel(request.task)} · {new Date(request.created_at).toLocaleString("fr-FR")}{" "}
                      <span className={`badge${request.status === "ok" ? "" : " badge-error"}`}>
                        {request.status === "ok" ? "Succès" : "Échec"}
                      </span>
                    </summary>
                    <dl className="recap-list">
                      <div><dt>Modèle</dt><dd>{request.model_name}</dd></div>
                      <div><dt>Fournisseur</dt><dd>{request.provider}</dd></div>
                      <div><dt>Entrée</dt><dd>{formatNumber(request.input_tokens)}</dd></div>
                      <div><dt>Sortie</dt><dd>{formatNumber(request.output_tokens)}</dd></div>
                      <div><dt>Latence</dt><dd>{formatLatency(request.latency_ms)}</dd></div>
                      <div><dt>Coût estimé</dt><dd>{formatCost(request.estimated_cost)}</dd></div>
                      {request.error_code && <div><dt>Code d’erreur</dt><dd>{request.error_code}</dd></div>}
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </PageSlice>
      )}
    </section>
  );
}
