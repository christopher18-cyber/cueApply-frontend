import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { ErrorBanner } from "../components/ErrorBanner";

interface RunItem {
  id: string;
  title?: string;
  status?: string;
}

export function RunsPage() {
  const { user, logout } = useAuth();
  const [runs, setRuns] = useState<RunItem[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadRuns() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<RunItem[]>("/api/runs");
      setRuns(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load runs");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRuns();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await apiFetch<RunItem>("/api/runs", {
        method: "POST",
        body: JSON.stringify({ title: title.trim() }),
      });
      setRuns((prev) => [created, ...prev]);
      setTitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create run");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main style={{ maxWidth: 720, margin: "2rem auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Runs</h1>
          {user && (
            <small>
              {user.full_name} ({user.email}) · <code>{user.candidate_id}</code>
            </small>
          )}
        </div>
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </header>

      <ErrorBanner message={error} />

      <form onSubmit={handleCreate} style={{ display: "flex", gap: "0.5rem", margin: "1rem 0" }}>
        <input
          type="text"
          placeholder="New run title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit" disabled={creating}>
          {creating ? "Creating..." : "Create Run"}
        </button>
      </form>

      {loading ? (
        <p>Loading runs...</p>
      ) : runs.length === 0 ? (
        <p>No runs yet.</p>
      ) : (
        <ul>
          {runs.map((run) => (
            <li key={run.id}>
              <strong>{run.title ?? run.id}</strong>
              {run.status ? ` — ${run.status}` : ""}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}