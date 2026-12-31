import React from "react";
import type { ChatLifecycleStatus, RunStatus } from "../../shared/types";

interface Props {
  runStatus?: RunStatus;
  lifecycleStatus?: ChatLifecycleStatus;
  archivedTitle?: string;
  deletedTitle?: string;
}

/**
 * Renders quiet status badges for live run state and non-active chat/project lifecycle.
 */
export const RunStatusBadge: React.FC<Props> = ({
  runStatus,
  lifecycleStatus,
  archivedTitle = "Archived in Antigravity",
  deletedTitle = "Deleted in Antigravity — historical telemetry preserved"
}) => {
  const hasRun = runStatus === "running" || runStatus === "killed";
  const hasLifecycle =
    lifecycleStatus === "archived" || lifecycleStatus === "deleted";
  if (!hasRun && !hasLifecycle) {
    return null;
  }

  return (
    <>
      {runStatus === "running" && (
        <span className="badge status-pill-running">
          <span className="running-dot" aria-hidden="true" />
          Running
        </span>
      )}
      {runStatus === "killed" && (
        <span className="badge status-pill-killed">Killed</span>
      )}
      {lifecycleStatus === "archived" && (
        <span className="badge status-pill-archived" title={archivedTitle}>
          Archived
        </span>
      )}
      {lifecycleStatus === "deleted" && (
        <span className="badge status-pill-deleted" title={deletedTitle}>
          Deleted
        </span>
      )}
    </>
  );
};

export type ChatLifecycleFilter = "all" | "active" | "inactive";

export function matchesLifecycleFilter(
  status: ChatLifecycleStatus | undefined,
  filter: ChatLifecycleFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "active") return (status ?? "active") === "active";
  return status === "archived" || status === "deleted";
}

interface LifecycleFilterBarProps {
  value: ChatLifecycleFilter;
  onChange: (next: ChatLifecycleFilter) => void;
  activeCount: number;
  inactiveCount: number;
  entityLabel?: string;
}

/**
 * Compact 3-way filter shown only when archived or deleted items exist in the scope.
 */
export const LifecycleFilterBar: React.FC<LifecycleFilterBarProps> = ({
  value,
  onChange,
  activeCount,
  inactiveCount,
  entityLabel = "chats"
}) => {
  if (inactiveCount <= 0) {
    return null;
  }
  const totalCount = activeCount + inactiveCount;

  return (
    <div
      className="lifecycle-filter-group"
      role="group"
      aria-label={`Filter ${entityLabel} by status`}
    >
      <button
        type="button"
        className={`lifecycle-filter-btn${value === "all" ? " active" : ""}`}
        aria-pressed={value === "all"}
        onClick={() => onChange("all")}
      >
        All ({totalCount})
      </button>
      <button
        type="button"
        className={`lifecycle-filter-btn${value === "active" ? " active" : ""}`}
        aria-pressed={value === "active"}
        onClick={() => onChange("active")}
      >
        Active ({activeCount})
      </button>
      <button
        type="button"
        className={`lifecycle-filter-btn${value === "inactive" ? " active" : ""}`}
        aria-pressed={value === "inactive"}
        title={`Archived and deleted ${entityLabel}`}
        onClick={() => onChange("inactive")}
      >
        Inactive ({inactiveCount})
      </button>
    </div>
  );
};
