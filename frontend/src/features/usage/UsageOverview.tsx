import { PageSlice } from "@/shared/ui/PageViews";
import { InlineMessage } from "@/shared/ui/PageState";
import type { UsageDashboard } from "@/shared/api/usage";

import { formatCost, formatLatency, formatNumber, formatPercent, taskLabel } from "./formatUsage";

export function UsageOverview({ data }: { data: UsageDashboard }) {
  const { totals } = data;
  if (totals.requests === 0) {
    return (
      <section className="card">
        <h2>Indicateurs</h2>
        <InlineMessage>Aucune activité IA enregistrée sur cette période.</InlineMessage>
      </section>
    );
  }

  return (
    <>
      <section className="card">
        <h2>Indicateurs</h2>
        <dl className="kpi-list usage-kpis">
          <div className="kpi-row">
            <dt>Requêtes suivies</dt>
            <dd>{formatNumber(totals.requests)}</dd>
          </div>
          <div className="kpi-row">
            <dt>Tokens relevés</dt>
            <dd>
              {formatNumber(totals.input_tokens + totals.output_tokens)}
              <span className="item-meta usage-kpi-detail">
                {formatNumber(totals.input_tokens)} entrée · {formatNumber(totals.output_tokens)} sortie
              </span>
            </dd>
          </div>
          <div className="kpi-row">
            <dt>Coût estimé</dt>
            <dd>
              {formatCost(totals.estimated_requests === 0 ? null : totals.estimated_cost)}
              {totals.estimated_requests !== undefined && (
                <span className="item-meta usage-kpi-detail">
                  {formatNumber(totals.estimated_requests)} sur {formatNumber(totals.requests)} estimées
                </span>
              )}
            </dd>
          </div>
          <div className="kpi-row">
            <dt>Latence moyenne</dt>
            <dd>{formatLatency(totals.average_latency_ms)}</dd>
          </div>
          <div className="kpi-row">
            <dt>Latence p95</dt>
            <dd>
              {formatLatency(totals.p95_latency_ms ?? null)}
              <span className="item-meta usage-kpi-detail">
                Au moins 95 % des mesures à cette durée ou moins
              </span>
            </dd>
          </div>
          <div className="kpi-row">
            <dt>Taux de succès</dt>
            <dd>
              {formatPercent(totals.success_rate)}
              <span className="item-meta usage-kpi-detail">{formatNumber(totals.failures)} échec(s)</span>
            </dd>
          </div>
        </dl>
      </section>
      <section className="card">
        <h2>Usage par activité</h2>
        {data.by_task ? (
          <PageSlice key={data.since} items={data.by_task} size={4} label="Pages des activités">
            {(visible) => (
              <ul className="list usage-activities">
                {visible.map((activity) => (
                  <li key={activity.task}>
                    <div className="row between">
                      <strong>{taskLabel(activity.task)}</strong>
                      {activity.failures > 0 && <span className="badge badge-error">{formatNumber(activity.failures)} échec(s)</span>}
                    </div>
                    <p className="item-meta">
                      {formatNumber(activity.requests)} requête(s) · {formatNumber(activity.tokens)} tokens ·{" "}
                      {activity.estimated_cost === null ? "Coût indisponible" : `${formatCost(activity.estimated_cost)} estimés`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </PageSlice>
        ) : (
          <InlineMessage>La répartition par activité nécessite la nouvelle version du serveur.</InlineMessage>
        )}
        <p className="item-meta usage-measurement-note">
          {totals.latency_samples !== undefined &&
            `${formatNumber(totals.latency_samples)} mesure(s) de latence, tentatives internes comprises. `}
          Les estimations suivent la grille {data.price_schedule_version} et couvrent les tokens relevés.
        </p>
      </section>
    </>
  );
}
