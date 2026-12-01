import React from "react";
import type { RunStatus } from "../../shared/types";

interface Props {
  runStatus?: RunStatus;
}

/**
 * Renders a quiet live status badge only for actively running or killed sessions.
 */
export const RunStatusBadge: React.FC<Props> = ({ runStatus }) => {
  if (runStatus === "running") {
    return (
      <span className="badge status-pill-running">
        <span className="running-dot" aria-hidden="true" />
        Running
      </span>
    );
  }
  if (runStatus === "killed") {
    return <span className="badge status-pill-killed">Killed</span>;
  }
  return null;
};
