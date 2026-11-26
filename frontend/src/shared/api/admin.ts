const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8001/api/v1";

export interface UsageSummary {
  calls: number;
  input_tokens: number;
  output_tokens: number;
  estimated_cost: number;
  average_latency_ms: number;
  failures: number;
  price_schedule_version: string;
  cost_is_estimate: boolean;
}

export interface UsageRequest {
  request_id: string;
  model_name: string;
  task: string;
  language: string | null;
  attempt: number;
  input_tokens: number | null;
  output_tokens: number | null;
  latency_ms: number | null;
  status: string;
  error_code: string | null;
  estimated_cost: number | null;
  created_at: string;
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { credentials: "include" });
  if (response.status === 403) throw new Error("Accès réservé aux administrateurs.");
  if (!response.ok) throw new Error("Chargement impossible.");
  return (await response.json()) as T;
}

export function getUsageSummary(days = 7): Promise<UsageSummary> {
  return get(`/admin/llm/usage/summary?days=${days}`);
}

export function getUsageRequests(days = 7, limit = 50): Promise<UsageRequest[]> {
  return get(`/admin/llm/usage/requests?days=${days}&limit=${limit}`);
}
