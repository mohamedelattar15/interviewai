import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { UsageOverview } from "@/features/usage/UsageOverview";
import type { UsageDashboard } from "@/shared/api/usage";

afterEach(cleanup);

const dashboard: UsageDashboard = {
  since: null,
  granularity: "day",
  totals: {
    requests: 2,
    input_tokens: 10,
    output_tokens: 5,
    estimated_cost: 0.000009,
    average_latency_ms: 150,
    success_rate: 0.5,
    failures: 1,
  },
  series: [],
  by_model: [],
  price_schedule_version: "test",
  cost_is_estimate: true,
};

describe("UsageOverview", () => {
  it("shows the measured latency, cost coverage and named activities", () => {
    render(<UsageOverview data={{
      ...dashboard,
      totals: { ...dashboard.totals, estimated_requests: 1, latency_samples: 2, p95_latency_ms: 200 },
      by_task: [{ task: "decide", requests: 2, failures: 1, tokens: 15, estimated_cost: 0.000009 }],
    }} />);

    expect(screen.getByText("200 ms")).toBeVisible();
    expect(screen.getByText("1 sur 2 estimées")).toBeVisible();
    expect(screen.getByText("Choix des questions")).toBeVisible();
  });

  it("keeps the existing statistics visible before the API process is restarted", () => {
    render(<UsageOverview data={dashboard} />);

    expect(screen.getByText("150 ms")).toBeVisible();
    expect(screen.getByText(/répartition par activité nécessite/)).toBeVisible();
    expect(screen.queryByText(/estimées/)).toBeNull();
  });
});
