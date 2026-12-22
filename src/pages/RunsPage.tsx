import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, apiBlob, apiFetch, messageOf } from "../api/client";
import {
  getActiveRun,
  setActiveRun,
  startRun,
  submitDecision,
  waitForRun,
} from "../api/runs";
import { useAuth } from "../auth/AuthContext";
import { ErrorBanner } from "../components/ErrorBanner";
import { ScoreBar, StatusBadge } from "../components/StatusBadge";
import type { Application, ApplicationStatus } from "../lib/types";

type Filter = "all" | "review" | "approved" | "rejected";

const FILTERS: { id: Filter; label: string; statuses: ApplicationStatus[] | null }[] = [
  { id: "all", label: "All", statuses: null },
  { id: "review", label: "To review", statuses: ["PENDING_REVIEW", "NEEDS_REVISION"] },
  { id: "approved", label: "Approved", statuses: ["APPROVED", "SUBMITTED"] },
  { id: "rejected", label: "Rejected", statuses: ["REJECTED"] },
];

export function RunsPage() {
  const { user } = useAuth();
  const candidateId = user?.candidate_id ?? "";

  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfState, setPdfState] = useState<"none" | "loading" | "ready" | "error">("none");
  const abortRef = useRef<AbortController | null>(null);

  const loadApps = useCallback(async () => {
    const data = await apiFetch<{ applications: Application[] }>(
      `/api/candidates/${candidateId}/applications`,
    );
    setApps(data.applications);
  }, [candidateId]);

  const track = useCallback(
    async (runId: string, label: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy(label);
      setError(null);
      setNotices([]);
      setActiveRun(runId);
      try {
        const run = await waitForRun(runId, controller.signal);
        setActiveRun(null);
        await loadApps();
        if (run.workflow_status === "FAILED") {
          setError(run.errors.join(" ") || "Something went wrong. Please try again.");
        } else {
          setNotices(run.errors);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setActiveRun(null);
        setError(messageOf(err));
      } finally {
        if (!controller.signal.aborted) setBusy(null);
      }
    },
    [loadApps],
  );

  useEffect(() => {
    (async () => {
      try {
        await loadApps();
        try {
          await apiFetch(`/api/candidates/${candidateId}`);
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) setNeedsProfile(true);
        }
        const active = getActiveRun();
        if (active) void track(active, "Finishing your last request...");
      } catch (err) {
        setError(messageOf(err));
      } finally {
        setLoading(false);
      }
    })();
    return () => abortRef.current?.abort();
  }, [candidateId, loadApps, track]);

  const activeFilter = FILTERS.find((f) => f.id === filter) ?? FILTERS[0];
  const visible = apps.filter(
    (a) => !activeFilter.statuses || activeFilter.statuses.includes(a.status),
  );
  const selected = visible.find((a) => a.application_id === selectedId) ?? visible[0] ?? null;
  const selectedApp = selected?.application_id;
  const selectedStamp = selected?.updated_at;
  const hasPdf = Boolean(selected?.pdf_path);

  useEffect(() => {
    if (!selectedApp || !hasPdf) {
      setPdfUrl(null);
      setPdfState("none");
      return;
    }
    let stale = false;
    let objectUrl: string | null = null;
    setPdfState("loading");
    apiBlob(`/api/applications/${selectedApp}/pdf`)
      .then((blob) => {
        if (stale) return;
        objectUrl = URL.createObjectURL(blob);
        setPdfUrl(objectUrl);
        setPdfState("ready");
      })
      .catch(() => {
        if (!stale) setPdfState("error");
      });
    return () => {
      stale = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedApp, selectedStamp, hasPdf]);

  async function findJobs() {
    setError(null);
    try {
      const run = await startRun(candidateId);
      void track(run.run_id, "Finding jobs and writing your resumes. This takes a few minutes.");
    } catch (err) {
      setError(messageOf(err));
    }
  }

  async function decide(app: Application, status: "APPROVED" | "NEEDS_REVISION" | "REJECTED") {
    setError(null);
    try {
      const run = await submitDecision(
        app.run_id,
        app.application_id,
        status,
        notes[app.application_id] ?? "",
      );
      void track(
        run.run_id,
        status === "NEEDS_REVISION" ? "Rewriting your resume..." : "Saving your decision...",
      );
    } catch (err) {
      setError(messageOf(err));
    }
  }

  const counts = (statuses: ApplicationStatus[] | null) =>
    apps.filter((a) => !statuses || statuses.includes(a.status)).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Your jobs</h1>
          <p>Read each resume, then approve it, ask for changes or reject it.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={findJobs}
          disabled={busy !== null || loading || needsProfile}
        >
          Find new jobs
        </button>
      </div>

      <div className="stack" style={{ marginBottom: "1rem" }}>
        {needsProfile && (
          <div className="callout callout-warn">
            Add your skills and projects first, so the resumes can be written from your real work.{" "}
            <Link to="/profile">Set up your profile</Link>
          </div>
        )}
        {busy && (
          <div className="callout callout-info progress" role="status">
            <span className="spinner" />
            {busy}
          </div>
        )}
        <ErrorBanner message={error} />
        {notices.length > 0 && (
          <div className="callout callout-warn">
            Some jobs could not be finished:
            <ul>
              {notices.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="tabs" role="group" aria-label="Filter jobs">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className="tab"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label} ({counts(f.statuses)})
          </button>
        ))}
      </div>

      {loading ? (
        <p className="hint">Loading your jobs...</p>
      ) : visible.length === 0 ? (
        <div className="card empty">
          <h2>{apps.length === 0 ? "No jobs yet" : "Nothing in this tab"}</h2>
          <p>
            {apps.length === 0
              ? "Select Find new jobs, or paste a job you found yourself. Each one gets a resume written for it."
              : "Try another tab."}
          </p>
          {apps.length === 0 && (
            <Link to="/add-job" className="btn">
              Add a job
            </Link>
          )}
        </div>
      ) : (
        <div className="split">
          <div className="job-list">
            {visible.map((app) => (
              <button
                key={app.application_id}
                type="button"
                className="job-card"
                aria-current={app.application_id === selectedApp}
                onClick={() => setSelectedId(app.application_id)}
              >
                <div className="row">
                  <h3>{app.job.title}</h3>
                  <StatusBadge status={app.status} />
                </div>
                <span className="meta">
                  {app.job.company} · {app.job.location}
                </span>
                <div className="row">
                  <ScoreBar score={app.job.match_score} />
                  {app.unsupported_claims && app.unsupported_claims.length > 0 && (
                    <span className="badge badge-review">Check resume</span>
                  )}
                </div>
              </button>
            ))}
          </div>

          {selected && (
            <section className="card detail" aria-label="Job details">
              <div className="detail-head">
                <div>
                  <h2>{selected.job.title}</h2>
                  <p className="meta">
                    {selected.job.company} · {selected.job.location}
                  </p>
                </div>
                <StatusBadge status={selected.status} />
              </div>
              <div className="actions" style={{ marginTop: 0 }}>
                {selected.job.url.startsWith("http") && (
                  <a className="btn btn-sm" href={selected.job.url} target="_blank" rel="noreferrer">
                    Open job post
                  </a>
                )}
                {pdfUrl && (
                  <a
                    className="btn btn-sm"
                    href={pdfUrl}
                    download={`resume-${selected.job.company}.pdf`}
                  >
                    Download resume
                  </a>
                )}
              </div>

              {selected.unsupported_claims && selected.unsupported_claims.length > 0 && (
                <div className="callout callout-warn" role="alert" style={{ marginTop: "1rem" }}>
                  <strong>Check these before approving:</strong>
                  <ul>
                    {selected.unsupported_claims.map((claim) => (
                      <li key={claim}>{claim}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="section-label">Summary on this resume</div>
              <p>{selected.tailored_summary}</p>

              {selected.job.matched_skills.length > 0 && (
                <>
                  <div className="section-label">Your skills this job mentions</div>
                  <div className="chips">
                    {selected.job.matched_skills.map((s) => (
                      <span className="chip" key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                </>
              )}

              <div className="section-label">Resume</div>
              {pdfState === "ready" && pdfUrl ? (
                <iframe className="pdf-frame" title="Resume preview" src={pdfUrl} />
              ) : (
                <div className="pdf-empty">
                  {pdfState === "loading"
                    ? "Loading resume..."
                    : pdfState === "error"
                      ? "The resume could not be loaded."
                      : "No resume yet."}
                </div>
              )}

              {selected.status === "PENDING_REVIEW" && (
                <>
                  <div className="section-label">Your decision</div>
                  <div className="field">
                    <label htmlFor="notes" className="hint">
                      Want changes? Say what to fix, then choose Request changes.
                    </label>
                    <textarea
                      id="notes"
                      className="textarea"
                      value={notes[selected.application_id] ?? ""}
                      onChange={(e) =>
                        setNotes({ ...notes, [selected.application_id]: e.target.value })
                      }
                      placeholder="For example: shorten the summary and remove anything about team leadership"
                    />
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy !== null}
                      onClick={() => decide(selected, "APPROVED")}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={busy !== null}
                      onClick={() => decide(selected, "NEEDS_REVISION")}
                    >
                      Request changes
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={busy !== null}
                      onClick={() => decide(selected, "REJECTED")}
                    >
                      Reject
                    </button>
                  </div>
                </>
              )}

              {selected.status === "APPROVED" && (
                <div className="callout callout-info" style={{ marginTop: "1rem" }}>
                  Approved. Nothing has been sent yet: download the resume and apply on the job
                  site yourself for now.
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}