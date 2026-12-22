import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { messageOf } from "../api/client";
import { setActiveRun, startRunFromLink, waitForRun } from "../api/runs";
import { ErrorBanner } from "../components/ErrorBanner";
import { Field } from "../components/Field";

export function AddJobPage() {
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!url.trim() && !text.trim()) {
      setError("Paste a link to the job, or paste the job description.");
      return;
    }
    setError(null);
    setWorking(true);
    try {
      const run = await startRunFromLink({
        url: url.trim() || undefined,
        text: text.trim() || undefined,
        title: title.trim() || undefined,
        company: company.trim() || undefined,
      });
      setActiveRun(run.run_id);
      const result = await waitForRun(run.run_id, new AbortController().signal);
      setActiveRun(null);
      if (result.workflow_status === "FAILED") {
        throw new Error(result.errors.join(" ") || "The resume could not be written.");
      }
      navigate("/runs");
    } catch (err) {
      setError(messageOf(err));
      setWorking(false);
    }
  }

  return (
    <div className="page-narrow">
      <div className="page-head">
        <div>
          <h1>Add a job</h1>
          <p>Found a job yourself? Paste it here and get a resume written for it.</p>
        </div>
      </div>

      <form className="card stack" onSubmit={handleSubmit}>
        <ErrorBanner message={error} />
        <Field
          label="Link to the job"
          htmlFor="url"
          hint="Works for most company career pages. Sites that need a login, like LinkedIn, usually do not."
        >
          <input
            id="url"
            className="input"
            type="url"
            placeholder="https://"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={working}
          />
        </Field>
        <Field
          label="Or paste the job description"
          htmlFor="text"
          hint="Use this when the link cannot be read."
        >
          <textarea
            id="text"
            className="textarea"
            style={{ minHeight: "12rem" }}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={working}
          />
        </Field>
        <div className="form-grid">
          <Field label="Job title (optional)" htmlFor="title">
            <input
              id="title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={working}
            />
          </Field>
          <Field label="Company (optional)" htmlFor="company">
            <input
              id="company"
              className="input"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              disabled={working}
            />
          </Field>
        </div>
        {working ? (
          <div className="callout callout-info progress" role="status">
            <span className="spinner" />
            Writing your resume. This takes about a minute.
          </div>
        ) : (
          <div>
            <button type="submit" className="btn btn-primary">
              Write my resume
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
