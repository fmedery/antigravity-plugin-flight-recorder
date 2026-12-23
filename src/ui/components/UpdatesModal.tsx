import React, { useEffect, useRef } from "react";
import type { UpdateCheckResult } from "../../shared/types.js";
import { fmtRelativeAge } from "../format.js";

export interface UpdatesModalProps {
  currentVersion: string;
  updateResult: UpdateCheckResult | null;
  checking: boolean;
  autoCheckEnabled: boolean;
  savingPref: boolean;
  errorText: string | null;
  nowTickMs: number;
  onClose: () => void;
  onCheckNow: () => void;
  onToggleAutoCheck: (enabled: boolean) => void;
  onOpenExternalUrl: (url: string) => void;
  onCopyText: (text: string, notice: string) => void;
}

export const UpdatesModal: React.FC<UpdatesModalProps> = ({
  currentVersion,
  updateResult,
  checking,
  autoCheckEnabled,
  savingPref,
  errorText,
  nowTickMs,
  onClose,
  onCheckNow,
  onToggleAutoCheck,
  onOpenExternalUrl,
  onCopyText
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const effectiveError =
    errorText ??
    (updateResult?.status === "error"
      ? updateResult.message ?? "Could not reach GitHub."
      : null);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Updates"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card updates-modal-card">
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <strong style={{ fontSize: 15 }}>Updates</strong>
            <span className="app-version">v{currentVersion}</span>
            <span
              className={
                autoCheckEnabled
                  ? "badge update-mode-badge-auto"
                  : "badge update-mode-badge-manual"
              }
              title={
                autoCheckEnabled
                  ? "Flight Recorder checks GitHub Releases once every 24 hours on dashboard open"
                  : "Automatic update checks are off — click Check Now to check manually"
              }
            >
              {autoCheckEnabled ? "Auto (daily)" : "Manual only"}
            </span>
          </div>
          <div style={{ fontSize: 12, color: "var(--txt-secondary)", marginTop: 2 }}>
            Check GitHub Releases for newer Flight Recorder versions.
          </div>
        </div>

        <div className="updates-status-box" role="status">
          {updateResult?.status === "update_available" &&
          updateResult.latestVersion ? (
            <>
              <div className="updates-status-head">
                <strong>
                  Update available: v{updateResult.currentVersion} → v
                  {updateResult.latestVersion}
                </strong>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    onOpenExternalUrl(
                      updateResult.releaseUrl ?? updateResult.repoUrl
                    )
                  }
                >
                  {updateResult.releaseUrl &&
                  updateResult.releaseUrl !== updateResult.repoUrl
                    ? "View Release"
                    : "View on GitHub"}
                </button>
              </div>
              <div className="update-banner-body">
                {updateResult.installMethod === "marketplace" ? (
                  <div>
                    Managed by Antigravity — update from{" "}
                    <strong>Customizations → Installed</strong> in Antigravity.
                  </div>
                ) : updateResult.installMethod === "git" &&
                  updateResult.updateCommand ? (
                  <>
                    <div className="update-banner-cmd-row">
                      <code className="update-banner-cmd">
                        {updateResult.updateCommand}
                      </code>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          onCopyText(
                            updateResult.updateCommand!,
                            "Copied git update command to clipboard."
                          )
                        }
                      >
                        Copy command
                      </button>
                    </div>
                    <div>
                      After pulling, quit and reopen Antigravity to load the new
                      version.
                    </div>
                  </>
                ) : (
                  <div>
                    Download the latest ZIP from GitHub and replace your{" "}
                    <code>flight-recorder</code> plugins folder (or update from{" "}
                    <strong>Customizations → Installed</strong>), then quit and
                    reopen Antigravity.
                  </div>
                )}
              </div>
              <div className="updates-status-meta">
                Last checked: {fmtRelativeAge(updateResult.checkedAtMs, nowTickMs)}
              </div>
            </>
          ) : effectiveError ? (
            <div style={{ color: "var(--txt-danger)" }}>
              Update check failed: {effectiveError}
            </div>
          ) : updateResult?.status === "up_to_date" ? (
            <>
              <div style={{ fontWeight: 600 }}>
                Flight Recorder v{updateResult.currentVersion} is up to date.
              </div>
              <div className="updates-status-meta">
                Last checked: {fmtRelativeAge(updateResult.checkedAtMs, nowTickMs)}
              </div>
            </>
          ) : !autoCheckEnabled ? (
            <div>
              <div style={{ fontWeight: 600 }}>Manual update checks only</div>
              <div style={{ color: "var(--txt-secondary)", marginTop: 3 }}>
                Automatic checks are off by default. Click <strong>Check Now</strong> to
                check GitHub Releases, or enable automatic daily checks below.
              </div>
            </div>
          ) : (
            <div style={{ color: "var(--txt-secondary)" }}>
              No update check run in this session yet.
            </div>
          )}
        </div>

        <div className="updates-pref-row">
          <label className="updates-pref-label">
            <input
              type="checkbox"
              checked={autoCheckEnabled}
              disabled={savingPref}
              onChange={(e) => onToggleAutoCheck(e.target.checked)}
            />
            <span>Check for updates automatically (daily)</span>
          </label>
          <div className="updates-pref-desc">
            Checks GitHub Releases at most once every 24 hours when opening
            Flight Recorder (generic <code>User-Agent</code>, no telemetry or
            identifiers). Manual <strong>Check Now</strong> always remains
            available.
          </div>
        </div>

        <div className="modal-footer">
          <div style={{ fontSize: 12, color: "var(--txt-secondary)" }}>
            {savingPref ? "Saving preference..." : ""}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={checking}
              onClick={onCheckNow}
            >
              {checking ? "Checking..." : "Check Now"}
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              className="btn"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
