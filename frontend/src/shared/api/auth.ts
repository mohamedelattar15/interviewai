const AUTH_API_URL = process.env.NEXT_PUBLIC_AUTH_API_URL ?? "http://localhost:8001/api/v1";

export interface CurrentUser {
  id: string;
  email: string;
  role: "candidate" | "admin";
}

async function readError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as
    | { detail?: string; message?: string; error?: { message?: string } }
    | null;
  if (response.status === 401) return "Email ou mot de passe incorrect, ou session expirée.";
  return body?.error?.message ?? body?.message ?? body?.detail ?? "La demande n’a pas abouti. Réessayez.";
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${AUTH_API_URL}${path}`, { ...init, credentials: "include" });
  } catch {
    throw new Error(`Impossible de joindre l’API (${AUTH_API_URL}). Vérifiez que le backend est démarré.`);
  }
}

export async function register(email: string, password: string): Promise<void> {
  const response = await send("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(await readError(response));
}

export async function login(email: string, password: string): Promise<void> {
  const body = new URLSearchParams({ username: email, password });
  const response = await send("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) throw new Error(await readError(response));
}

export async function getCurrentUser(): Promise<CurrentUser> {
  const response = await send("/auth/me");
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as CurrentUser;
}

export async function logout(): Promise<void> {
  const response = await send("/auth/logout", { method: "POST" });
  if (!response.ok) throw new Error(await readError(response));
}
