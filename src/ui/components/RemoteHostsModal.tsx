import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  deriveHostIdFromSshTarget,
  normalizeHostId
} from "../../shared/hosts.js";
import type {
  RemoteHostInfo,
  RemoteSyncMode,
  RemoteSyncStatusKind,
  RemoteSyncStatusRecord,
  SavedRemoteHostConfig
} from "../../shared/types.js";
import { fmtBytes, fmtRelativeAge } from "../format.js";

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

export interface RemoteHostsModalProps {
  remoteHosts: RemoteHostInfo[];
  savedRemoteHosts?: SavedRemoteHostConfig[];
  remoteSyncStatuses?: Record<string, RemoteSyncStatusRecord>;
  remotesDir?: string;
  syncScriptPath?: string;
  importing?: boolean;
  removingHostId: string | null;
  savingHostConfig?: boolean;
  deletingConfigHostId?: string | null;
  openingRemotesDir?: boolean;
  rescanning?: boolean;
  nowTickMs?: number;
  onClose: () => void;
  onRescan?: () => Promise<void> | void;
  onOpenRemotesDir?: () => Promise<void> | void;
  onImportSnapshot?: (input: {
    hostId: string;
    displayName: string;
    sqliteBase64: string;
  }) => Promise<void>;
  onRemoveHost?: (hostId: string) => Promise<void>;
  onSaveHostConfig?: (input: {
    sshTarget: string;
    hostId?: string;
    mode: RemoteSyncMode;
  }) => Promise<void>;
  onDeleteHostConfig?: (hostId: string) => Promise<void>;
  onSetupAutomationInChat?: () => void;
  onCopyText: (text: string, notice: string) => void;
}

interface UnifiedRemoteHost {
  hostId: string;
  config?: SavedRemoteHostConfig;
  snapshot?: RemoteHostInfo;
}

function quoteScriptPath(scriptPath: string): string {
  return /\s/.test(scriptPath) ? `"${scriptPath}"` : scriptPath;
}

function getOpenFolderLabel(dirPath: string): string {
  if (dirPath.includes("/Library/Application Support/")) {
    return "Open in Finder";
  }
  if (/^[A-Za-z]:\\/.test(dirPath)) {
    return "Open in Explorer";
  }
  if (typeof navigator !== "undefined") {
    const ua = `${navigator.platform || ""} ${navigator.userAgent || ""}`;
    if (/mac/i.test(ua)) return "Open in Finder";
    if (/win/i.test(ua)) return "Open in Explorer";
  }
  return "Open Folder";
}

export const RemoteHostsModal: React.FC<RemoteHostsModalProps> = ({
  remoteHosts,
  savedRemoteHosts = [],
  remoteSyncStatuses = {},
  remotesDir,
  syncScriptPath,
  removingHostId,
  savingHostConfig = false,
  deletingConfigHostId = null,
  openingRemotesDir = false,
  rescanning = false,
  nowTickMs,
  onClose,
  onRescan,
  onOpenRemotesDir,
  onSaveHostConfig,
  onDeleteHostConfig,
  onSetupAutomationInChat,
  onCopyText
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [configTarget, setConfigTarget] = useState("");
  const [configLabel, setConfigLabel] = useState("");
  const [configError, setConfigError] = useState<string | null>(null);
  const [configNotice, setConfigNotice] = useState<string | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const unifiedHosts = useMemo<UnifiedRemoteHost[]>(() => {
    const byId = new Map<string, UnifiedRemoteHost>();
    for (const config of savedRemoteHosts) {
      byId.set(config.hostId, { hostId: config.hostId, config });
    }
    for (const snapshot of remoteHosts) {
      const existing = byId.get(snapshot.hostId);
      if (existing) {
        existing.snapshot = snapshot;
      } else {
        byId.set(snapshot.hostId, { hostId: snapshot.hostId, snapshot });
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      a.hostId.localeCompare(b.hostId)
    );
  }, [savedRemoteHosts, remoteHosts]);

  const effectiveRemotesDir = remotesDir || "<flight-recorder-data-dir>/remotes";
  const openFolderLabel = getOpenFolderLabel(effectiveRemotesDir);
  const effectiveScriptPath =
    syncScriptPath ||
    "~/.gemini/config/plugins/flight-recorder/scripts/sync-remote.mjs";
  const cliSyncCommand = `node ${quoteScriptPath(effectiveScriptPath)} --all`;

  const handleSaveHost = async () => {
    if (!onSaveHostConfig) return;
    setConfigError(null);
    setConfigNotice(null);
    const target = configTarget.trim();
    if (!target) {
      setConfigError("Enter an SSH target (e.g. ubuntu@10.0.0.5 or devbox).");
      return;
    }
    if (
      target.startsWith("-") ||
      CONTROL_CHAR_RE.test(target) ||
      /\s/.test(target)
    ) {
      setConfigError(
        'Enter a single SSH host alias or user@host without spaces or a leading "-".'
      );
      return;
    }
    const label = configLabel.trim();
    const resolvedId = label
      ? normalizeHostId(label)
      : deriveHostIdFromSshTarget(target);
    if (!resolvedId) {
      setConfigError(
        label
          ? 'Invalid host label. Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").'
          : "Could not derive a valid host label from that SSH target. Enter a custom label."
      );
      return;
    }

    try {
      await onSaveHostConfig({
        sshTarget: target,
        ...(label ? { hostId: resolvedId } : {}),
        mode: "raw"
      });
      setConfigTarget("");
      setConfigLabel("");
      setConfigNotice(
        `Saved "${resolvedId}" (${target}). Saving does not run SSH immediately — the first sync runs on the next 5-min automation tick (or trigger now via Automations → Run Now or the CLI below), then loads within 30s or on Refresh.`
      );
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRemoveEntry = async (entry: UnifiedRemoteHost) => {
    setConfigNotice(null);
    if (entry.config && onDeleteHostConfig) {
      await onDeleteHostConfig(entry.hostId);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card remotes-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="remotes-modal-title"
      >
        <div className="modal-header remotes-modal-header">
          <div>
            <h3 id="remotes-modal-title" style={{ margin: 0, fontSize: 15 }}>
              Remote SSH Hosts
            </h3>
            <div style={{ fontSize: 12, color: "var(--txt-secondary)", marginTop: 2 }}>
              Sync remote Linux SSH sessions using passwordless SSH keys (ssh-agent).
            </div>
          </div>
          <div className="remotes-modal-header-actions">
            {onRescan && (
              <button
                type="button"
                className="btn btn-sm"
                title="Rescan local and synced remote snapshots now"
                disabled={rescanning}
                onClick={() => void onRescan()}
              >
                {rescanning ? "Refreshing..." : "Refresh"}
              </button>
            )}
            <button
              ref={closeBtnRef}
              type="button"
              className="btn btn-sm"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>

        <div className="remotes-modal-body">
          <div className="remotes-modal-section">
            <div className="remotes-add-card">
              <div className="remotes-add-card-header">
                <div className="remotes-add-card-title">Add Remote Server</div>
                <div className="remotes-add-card-subtitle">
                  Enter an SSH target (<code>user@host</code> or alias from{" "}
                  <code>~/.ssh/config</code>) to include it in auto-sync.
                </div>
              </div>

              <form
                className="remotes-add-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveHost();
                }}
              >
                <label className="remotes-field">
                  <span className="remotes-field-label">SSH target</span>
                  <input
                    type="text"
                    className="input-field input-field-sm"
                    placeholder="ubuntu@10.0.0.5 or devbox"
                    value={configTarget}
                    onChange={(e) => {
                      setConfigTarget(e.target.value);
                      setConfigError(null);
                      setConfigNotice(null);
                    }}
                  />
                </label>

                <label className="remotes-field">
                  <span className="remotes-field-label">Label (optional)</span>
                  <input
                    type="text"
                    className="input-field input-field-sm"
                    placeholder="Auto from target"
                    value={configLabel}
                    onChange={(e) => {
                      setConfigLabel(e.target.value);
                      setConfigError(null);
                      setConfigNotice(null);
                    }}
                  />
                </label>

                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingHostConfig || !onSaveHostConfig}
                >
                  {savingHostConfig ? "Saving..." : "Save Host"}
                </button>
              </form>

              {configError && (
                <div className="remotes-form-error" role="alert">
                  {configError}
                </div>
              )}

              {configNotice && (
                <div className="remotes-form-notice" role="status">
                  {configNotice}
                </div>
              )}
            </div>
          </div>

          <div className="remotes-modal-section">
            <div className="remotes-section-title">
              SSH Hosts ({unifiedHosts.length})
            </div>

            {unifiedHosts.length === 0 ? (
              <div className="remotes-empty">
                No remote hosts added yet.
              </div>
            ) : (
              <div className="remotes-host-list">
                {unifiedHosts.map((entry) => {
                  const isRemoving =
                    removingHostId === entry.hostId ||
                    deletingConfigHostId === entry.hostId;
                  const canRemove = Boolean(entry.config && onDeleteHostConfig);
                  const statusRec = remoteSyncStatuses[entry.hostId];
                  let effectiveStatus: RemoteSyncStatusKind | null = null;
                  if (
                    entry.snapshot?.syncStatus === "error" ||
                    (entry.snapshot?.lastError && !statusRec)
                  ) {
                    effectiveStatus = "error";
                  } else if (statusRec) {
                    effectiveStatus = statusRec.status;
                  } else if (entry.snapshot?.syncStatus) {
                    effectiveStatus = entry.snapshot.syncStatus;
                  }
                  const isUnhealthy =
                    effectiveStatus === "unreachable" || effectiveStatus === "error";
                  const statusMessage =
                    statusRec?.message ?? entry.snapshot?.lastError ?? null;
                  const checkedAtMs =
                    statusRec?.checkedAtMs ?? entry.snapshot?.lastCheckedAtMs ?? null;
                  const effectiveNowMs = nowTickMs ?? Date.now();
                  return (
                    <div key={entry.hostId} className="remotes-host-row">
                      <div className="remotes-host-info">
                        <div className="remotes-host-name-row">
                          <span className="badge badge-host">
                            {effectiveStatus !== null && (
                              <span
                                className={`host-status-dot ${isUnhealthy ? "is-error" : "is-ok"}`}
                                aria-hidden="true"
                              />
                            )}
                            SSH · {entry.hostId}
                          </span>
                          {entry.config &&
                            entry.config.sshTarget !== entry.hostId && (
                              <code className="remotes-target-code">
                                {entry.config.sshTarget}
                              </code>
                            )}
                          {effectiveStatus === "unreachable" && (
                            <span className="badge badge-warning">Unreachable</span>
                          )}
                          {effectiveStatus === "error" && (
                            <span className="badge badge-danger">Sync Error</span>
                          )}
                        </div>
                        <div className="remotes-host-meta tabular">
                          {entry.snapshot
                            ? `${entry.snapshot.conversationCount} chat(s) · ${fmtBytes(entry.snapshot.fileSize)} · Synced ${fmtRelativeAge(entry.snapshot.lastSyncedAtMs, effectiveNowMs)}${!entry.config ? " · Auto-sync off (history kept)" : ""}`
                            : "Not synced yet · First sync runs on next 5-min automation tick (or Run Now / CLI below), then loads within 30s or on Refresh"}
                        </div>
                        {isUnhealthy && statusMessage && (
                          <div className="remotes-host-error">
                            {statusMessage}
                            {checkedAtMs
                              ? ` (checked ${fmtRelativeAge(checkedAtMs, effectiveNowMs)})`
                              : ""}
                          </div>
                        )}
                      </div>
                      {canRemove && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          title="Stop auto-syncing this host (synced chat history is preserved)"
                          disabled={isRemoving}
                          onClick={() => void handleRemoveEntry(entry)}
                        >
                          {isRemoving ? "Removing..." : "Remove"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="remotes-modal-section">
            <div className="remotes-automation-box">
              <div className="remotes-automation-copy">
                <div className="remotes-automation-title-row">
                  <div className="remotes-automation-title">
                    Schedule Remote Data Sync
                  </div>
                  <span className="badge remotes-required-badge">Required</span>
                </div>
                <div className="remotes-field-hint">
                  Required to automatically retrieve chat &amp; usage data from your saved
                  SSH hosts every 5 min (runs via Antigravity Automations with zero LLM
                  tokens; requires SSH keys, no password prompts). Newly saved hosts wait
                  for the next tick unless you click Run Now in Automations, and appear
                  within 30s or on Refresh.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!onSetupAutomationInChat}
                onClick={() => onSetupAutomationInChat?.()}
              >
                Set Up Scheduled Sync
              </button>
            </div>
          </div>

          <details className="remotes-modal-section remotes-advanced-details">
            <summary className="remotes-advanced-summary">
              CLI Sync
            </summary>

            <div className="remotes-advanced-body">
              <div className="remotes-cmd-block">
                <div className="remotes-cmd-row">
                  <code className="remotes-cmd-code">{cliSyncCommand}</code>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onCopyText(
                        cliSyncCommand,
                        "Copied CLI sync command to clipboard."
                      )
                    }
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div className="remotes-dir-row">
                <div className="remotes-field-hint remotes-dir-path">
                  Snapshots directory: <code>{effectiveRemotesDir}</code>
                </div>
                {onOpenRemotesDir && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={openingRemotesDir}
                    title={`Open ${effectiveRemotesDir} in your OS file manager`}
                    onClick={() => void onOpenRemotesDir()}
                  >
                    {openingRemotesDir ? "Opening..." : openFolderLabel}
                  </button>
                )}
              </div>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
};
