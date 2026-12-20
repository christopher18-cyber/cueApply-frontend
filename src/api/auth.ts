import { apiFetch } from "./client";

export interface AuthResponse {
  token: string;
  candidate_id: string;
  email: string;
  full_name: string;
}

export function registerUser(payload: {
  full_name: string;
  email: string;
  password: string;
}) {
  return apiFetch<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: { email: string; password: string }) {
  return apiFetch<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}