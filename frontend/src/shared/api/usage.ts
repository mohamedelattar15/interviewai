const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8001/api/v1";

export interface UsagePoint {
  bucket: string;
  requests: number;
  failures?: number;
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

export interface UsageTask {
  task: string;
  requests: number;
  failures: number;
  tokens: number;
  estimated_cost: number | null;
}

export interface UsageDashboard {
  since: string | null;
  granularity: "hour" | "day";
  totals: {
    requests: number;
    input_tokens: number;
    output_tokens: number;
    estimated_cost: number;
    estimated_requests?: number;
    average_latency_ms: number | null;
    latency_samples?: number;
    p95_latency_ms?: number | null;
    success_rate: number | null;
    failures: number;
  };
  series: UsagePoint[];
  by_model: UsageModel[];
  by_task?: UsageTask[];
  price_schedule_version: string;
  cost_is_estimate: boolean;
}

export async function getUsageDashboard(days: number, signal?: AbortSignal): Promise<UsageDashboard> {
  const response = await fetch(`${API_URL}/usage/dashboard?days=${days}`, { credentials: "include", signal });
  if (!response.ok) throw new Error("Impossible de charger les statistiques d’usage.");
  return (await response.json()) as UsageDashboard;
}

export interface UsageRequest {
  created_at: string;
  provider: string;
  model_name: string;
  task: string;
  input_tokens: number | null;
  output_tokens: number | null;
  latency_ms: number | null;
  status: string;
  error_code?: string | null;
  estimated_cost: number | null;
}

export async function getUsageRequests(days: number, limit = 50, signal?: AbortSignal): Promise<UsageRequest[]> {
  const response = await fetch(`${API_URL}/usage/requests?days=${days}&limit=${limit}`, {
    credentials: "include",
    signal,
  });
  if (!response.ok) throw new Error("Impossible de charger les requêtes récentes.");
  return (await response.json()) as UsageRequest[];
}
