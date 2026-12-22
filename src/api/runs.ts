import { apiFetch } from "./client";
import type { ApplicationStatus } from "../lib/types";

export type RunState = "RUNNING" | "AWAITING_REVIEW" | "COMPLETED" | "FAILED";

export interface RunResponse {
  run_id: string;
  workflow_status: RunState;
  errors: string[];
}

const ACTIVE_RUN_KEY = "cueapply_active_run";

/** The run we are waiting on, so a page refresh can pick it up again. */
export function getActiveRun(): string | null {
  return localStorage.getItem(ACTIVE_RUN_KEY);
}

export function setActiveRun(runId: string | null): void {
  if (runId) localStorage.setItem(ACTIVE_RUN_KEY, runId);
  else localStorage.removeItem(ACTIVE_RUN_KEY);
}

export function startRun(candidateId: string) {
  return apiFetch<RunResponse>("/api/runs/start", {
    method: "POST",
    body: JSON.stringify({ candidate_id: candidateId }),
  });
}

export function startRunFromLink(payload: {
  url?: string;
  text?: string;
  title?: string;
  company?: string;
}) {
  return apiFetch<RunResponse>("/api/runs/from-link", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function submitDecision(
  runId: string,
  applicationId: string,
  status: Extract<ApplicationStatus, "APPROVED" | "NEEDS_REVISION" | "REJECTED">,
  notes: string,
) {
  return apiFetch<RunResponse>(`/api/runs/${runId}/review`, {
    method: "POST",
    body: JSON.stringify({
      decisions: { [applicationId]: { status, reviewer_notes: notes.trim() || null } },
    }),
  });
}

function getRun(runId: string) {
  return apiFetch<RunResponse>(`/api/runs/${runId}`);
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

/** Check the run every few seconds until it stops working. */
export async function waitForRun(runId: string, signal: AbortSignal): Promise<RunResponse> {
  const deadline = Date.now() + 30 * 60 * 1000;
  let failures = 0;
  while (Date.now() < deadline) {
    try {
      const run = await getRun(runId);
      failures = 0;
      if (run.workflow_status !== "RUNNING") return run;
    } catch (err) {
      if (signal.aborted || ++failures >= 5) throw err;
    }
    await sleep(3000, signal);
  }
  throw new Error("This is taking too long. Refresh the page in a few minutes.");
}