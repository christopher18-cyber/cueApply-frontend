const TOKEN_KEY = "cueapply_token";
const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/** Turn the different error shapes (Spring, FastAPI, raw text) into one readable sentence. */
function friendly(value: unknown): string {
  if (typeof value === "string") {
    const text = value.trim();
    if (text.startsWith("{") || text.startsWith("[")) {
      try {
        return friendly(JSON.parse(text));
      } catch {
        /* not JSON, use the text as it is */
      }
    }
    return text;
  }
  if (Array.isArray(value)) {
    return value.map(friendly).filter(Boolean).join(" ");
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.msg === "string" && Array.isArray(record.loc)) {
      const field = record.loc.slice(1).join(" > ");
      return field ? `${field}: ${record.msg}` : record.msg;
    }
    for (const key of ["detail", "error", "message", "msg"]) {
      if (record[key] !== undefined) return friendly(record[key]);
    }
  }
  return "";
}

export function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong";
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
    throw new ApiError(
      friendly(data) || text || `Request failed (${res.status})`,
      res.status,
    );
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

export async function apiBlob(path: string): Promise<Blob> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new ApiError(`Could not load the PDF (${res.status})`, res.status);
  return res.blob();
}