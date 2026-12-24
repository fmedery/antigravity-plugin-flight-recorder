import React from "react";
import { isRemoteHost } from "../../shared/hosts.js";
import type { HostFilterOption } from "../../shared/types.js";
import { fmtRelativeAge } from "../format.js";

interface HostFilterBarProps {
  value: string;
  hosts: HostFilterOption[];
  loading?: boolean;
  onChange: (hostId: string) => void;
}

export const HostFilterBar: React.FC<HostFilterBarProps> = ({
  value,
  hosts,
  loading = false,
  onChange
}) => {
  if (!hosts || hosts.length <= 1) {
    return null;
  }

  return (
    <div
      role="toolbar"
      aria-label="Host filter"
      className="host-filter-bar"
    >
      <span className="host-filter-label">Host</span>
      <div role="group" aria-label="Host filter presets" className="host-filter-group">
        {hosts.map((host) => {
          const active = host.hostId === value;
          const isRemote = isRemoteHost(host.hostId);
          const isUnreachable = host.syncStatus === "unreachable";
          const isError = host.syncStatus === "error" || Boolean(host.lastError);
          const isUnhealthy = isRemote && (isUnreachable || isError);
          const showDot = isRemote && (isUnhealthy || host.syncStatus === "ok");

          const tooltipParts = [`${host.label}: ${host.chatCount} chat(s)`];
          if (isRemote) {
            if (isUnreachable) {
              tooltipParts.push(
                host.lastCheckedAtMs
                  ? `Unreachable (checked ${fmtRelativeAge(host.lastCheckedAtMs, Date.now())})`
                  : "Unreachable"
              );
            } else if (isError) {
              tooltipParts.push(
                host.lastCheckedAtMs
                  ? `Sync error (checked ${fmtRelativeAge(host.lastCheckedAtMs, Date.now())})`
                  : "Sync error"
              );
            } else if (host.syncStatus === "ok") {
              tooltipParts.push("Reachable");
            } else {
              tooltipParts.push("Auto-sync off (history kept)");
            }
          }
          if (host.lastSyncedAtMs) {
            tooltipParts.push(
              `Synced ${fmtRelativeAge(host.lastSyncedAtMs, Date.now())} (${new Date(host.lastSyncedAtMs).toLocaleString()})`
            );
          }
          if (host.lastError) {
            tooltipParts.push(host.lastError);
          }
          return (
            <button
              key={host.hostId}
              type="button"
              className={`host-filter-btn ${active ? "active" : ""}`}
              aria-pressed={active}
              aria-disabled={loading ? "true" : undefined}
              title={tooltipParts.join(" · ")}
              onClick={() => {
                if (loading || active) return;
                onChange(host.hostId);
              }}
            >
              {showDot && (
                <span
                  className={
                    isUnhealthy
                      ? "host-status-dot is-error host-error-dot"
                      : "host-status-dot is-ok"
                  }
                  aria-hidden="true"
                />
              )}
              <span>{host.label}</span>
              <span className="host-filter-count tabular">{host.chatCount}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
