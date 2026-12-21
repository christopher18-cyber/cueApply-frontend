const TOKEN_KEY = "cueapply_token";
const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const url = path.startsWith("http") ? path : `${BASE_URL}${path}`;
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  const data = text ? safeJson(text) : null;

  if (res.status === 401) {
    setToken(null);
    window.dispatchEvent(new Event("cueapply:unauthorized"));
  }

  if (!res.ok) {
    const record =
      data && typeof data === "object" ? (data as Record<string, unknown>) : null;
    const message =
      (record && typeof record.message === "string" && record.message) ||
      (record && typeof record.error === "string" && record.error) || // CHANGED
      text ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

// CHANGED: new, loads a PDF with your login token
export async function apiBlob(path: string): Promise<Blob> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new Error(`Could not load the PDF (${res.status})`);
  return res.blob();
}