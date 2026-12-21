import { useEffect, useState } from "react";
import { apiBlob, apiFetch } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { ErrorBanner } from "../components/ErrorBanner";

type Decision = "APPROVED" | "NEEDS_REVISION" | "REJECTED";

interface Application {
  application_id: string;
  run_id: string;
  status: string;
  tailored_summary: string;
  unsupported_claims?: string[];
  job: { title: string; company: string; url: string; match_score: number };
}

const STATUS_LABELS: Record<string, string> = {
  PENDING_REVIEW: "Waiting for your review",
  APPROVED: "Approved, not sent yet",
  REJECTED: "Rejected",
  SUBMITTED: "Submitted",
};

export function RunsPage() {
  const { user, logout } = useAuth();
  const [apps, setApps] = useState<Application[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>("Loading your applications...");
  const [error, setError] = useState<string | null>(null);

  async function loadApps() {
    const data = await apiFetch<{ applications: Application[] }>(
      `/api/candidates/${user!.candidate_id}/applications`,
    );
    setApps(data.applications);
  }

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    void run("Loading your applications...", loadApps);
  }, []);

  function findJobs() {
    void run("Finding jobs and writing resumes. This can take a few minutes...", async () => {
      const result = await apiFetch<{ errors: string[] }>("/api/runs/start", {
        method: "POST",
        body: JSON.stringify({ candidate_id: user!.candidate_id }),
      });
      await loadApps();
      if (result.errors.length) setError(result.errors.join(" | "));
    });
  }

  function decide(app: Application, status: Decision) {
    void run("Saving your decision...", async () => {
      await apiFetch(`/api/runs/${app.run_id}/review`, {
        method: "POST",
        body: JSON.stringify({
          decisions: {
            [app.application_id]: { status, reviewer_notes: notes[app.application_id] || null },
          },
        }),
      });
      await loadApps();
    });
  }

  function viewPdf(app: Application) {
    const tab = window.open("", "_blank"); // open first so it isn't blocked
    void run("Opening resume...", async () => {
      try {
        const blob = await apiBlob(`/api/applications/${app.application_id}/pdf`);
        if (tab) tab.location.href = URL.createObjectURL(blob);
      } catch (err) {
        tab?.close();
        throw err;
      }
    });
  }

  return (
    <main style={{ maxWidth: 720, margin: "2rem auto", padding: "0 1rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Your applications</h1>
          <small>
            {user?.full_name}, ID <code>{user?.candidate_id}</code>
          </small>
        </div>
        <button type="button" onClick={logout}>Sign out</button>
      </header>

      <p>
        <button type="button" onClick={findJobs} disabled={busy !== null}>Find jobs</button>
      </p>
      {busy && <p role="status">{busy}</p>}
      <ErrorBanner message={error} />
      {!busy && apps.length === 0 && <p>No applications yet. Select "Find jobs" to start.</p>}

      {apps.map((app) => (
        <article key={app.application_id} style={{ borderTop: "1px solid #cbd5e1", padding: "1rem 0" }}>
          <h2>{app.job.title} at {app.job.company}</h2>
          <p>
            {Math.round(app.job.match_score * 100)}% match. {STATUS_LABELS[app.status] ?? app.status}
          </p>
          <p>{app.tailored_summary}</p>
          {app.unsupported_claims && app.unsupported_claims.length > 0 && (
            <div role="alert" style={{ color: "#b45309", textAlign: "left" }}>
              <strong>Check these before approving:</strong>
              <ul>
                {app.unsupported_claims.map((claim) => <li key={claim}>{claim}</li>)}
              </ul>
            </div>
          )}
          <p>
            <a href={app.job.url} target="_blank" rel="noreferrer">View job post</a>{" "}
            <button type="button" onClick={() => viewPdf(app)} disabled={busy !== null}>View resume</button>
          </p>
          {app.status === "PENDING_REVIEW" && (
            <>
              <textarea
                aria-label="Changes you want"
                placeholder="Changes you want in this resume"
                value={notes[app.application_id] ?? ""}
                onChange={(e) => setNotes({ ...notes, [app.application_id]: e.target.value })}
                style={{ width: "100%" }}
              />
              <button type="button" onClick={() => decide(app, "APPROVED")} disabled={busy !== null}>Approve</button>{" "}
              <button type="button" onClick={() => decide(app, "NEEDS_REVISION")} disabled={busy !== null}>Revise</button>{" "}
              <button type="button" onClick={() => decide(app, "REJECTED")} disabled={busy !== null}>Reject</button>
            </>
          )}
        </article>
      ))}
    </main>
  );
}