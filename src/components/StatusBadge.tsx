import type { ApplicationStatus } from "../lib/types";

const LABELS: Record<ApplicationStatus, { text: string; className: string }> = {
  PENDING_REVIEW: { text: "To review", className: "badge-review" },
  NEEDS_REVISION: { text: "Rewriting", className: "badge-review" },
  APPROVED: { text: "Approved", className: "badge-approved" },
  SUBMITTED: { text: "Submitted", className: "badge-approved" },
  REJECTED: { text: "Rejected", className: "badge-rejected" },
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const label = LABELS[status] ?? { text: status, className: "badge-review" };
  return <span className={`badge ${label.className}`}>{label.text}</span>;
}

export function ScoreBar({ score }: { score: number }) {
  const percent = Math.round(Math.max(0, Math.min(1, score)) * 100);
  return (
    <span className="score" title="How many of your skills this job mentions">
      <span className="score-bar" aria-hidden="true">
        <i style={{ width: `${percent}%` }} />
      </span>
      {percent}% match
    </span>
  );
}
