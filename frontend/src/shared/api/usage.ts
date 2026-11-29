const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8001/api/v1";

export interface UsagePoint {
  bucket: string;
  requests: number;
  input_tokens: number;
  output_tokens: number;
  estimated_cost: number;
}

export interface UsageModel {
  model: string;
  provider: string;
  requests: number;
  tokens: number;
  estimated_cost: number;
}

export interface UsageDashboard {
  since: string | null;
  granularity: "hour" | "day";
  totals: {
    requests: number;
    input_tokens: number;
    output_tokens: number;
    estimated_cost: number;
    average_latency_ms: number | null;
    success_rate: number | null;
    failures: number;
  };
  series: UsagePoint[];
  by_model: UsageModel[];
  price_schedule_version: string;
  cost_is_estimate: boolean;
}

export async function getUsageDashboard(days: number): Promise<UsageDashboard> {
  const response = await fetch(`${API_URL}/usage/dashboard?days=${days}`, { credentials: "include" });
  if (!response.ok) throw new Error("Impossible de charger les statistiques d’usage.");
  return (await response.json()) as UsageDashboard;
}
