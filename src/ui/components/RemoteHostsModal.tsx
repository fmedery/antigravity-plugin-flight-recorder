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

const MAX_UPLOAD_BYTES = 32 * 1024 * 1024;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

export interface RemoteHostsModalProps {
  remoteHosts: RemoteHostInfo[];
  savedRemoteHosts?: SavedRemoteHostConfig[];
  remoteSyncStatuses?: Record<string, RemoteSyncStatusRecord>;
  remotesDir?: string;
  syncScriptPath?: string;
  importing: boolean;
  removingHostId: string | null;
  savingHostConfig?: boolean;
  deletingConfigHostId?: string | null;
  rescanning?: boolean;
  nowTickMs?: number;
  onClose: () => void;
  onRescan?: () => Promise<void> | void;
  onImportSnapshot: (input: {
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

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function quoteScriptPath(scriptPath: string): string {
  return /\s/.test(scriptPath) ? `"${scriptPath}"` : scriptPath;
}

export const RemoteHostsModal: React.FC<RemoteHostsModalProps> = ({
  remoteHosts,
  savedRemoteHosts = [],
  remoteSyncStatuses = {},
  remotesDir,
  syncScriptPath,
  importing,
  removingHostId,
  savingHostConfig = false,
  deletingConfigHostId = null,
  rescanning = false,
  nowTickMs,
  onClose,
  onRescan,
  onImportSnapshot,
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

  const [hostInput, setHostInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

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

  const normalizedInput = useMemo(
    () => normalizeHostId(hostInput),
    [hostInput]
  );

  const effectiveRemotesDir = remotesDir || "<flight-recorder-data-dir>/remotes";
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (file && !hostInput.trim()) {
      const autoName = normalizeHostId(file.name);
      if (autoName) {
        setHostInput(autoName);
      }
    }
  };

  const handleImport = async () => {
    setFormError(null);
    const safeId = normalizeHostId(hostInput);
    if (!safeId) {
      setFormError(
        'Enter a valid host label using letters, numbers, dots, underscores, or hyphens (not "local" or "all").'
      );
      return;
    }
    if (!selectedFile) {
      setFormError("Choose a tracker.sqlite snapshot file to import.");
      return;
    }
    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setFormError(
        `Selected file (${fmtBytes(selectedFile.size)}) exceeds the 32 MiB UI upload limit. Use the CLI sync command below instead.`
      );
      return;
    }

    try {
      const buf = await selectedFile.arrayBuffer();
      const sqliteBase64 = arrayBufferToBase64(buf);
      await onImportSnapshot({
        hostId: safeId,
        displayName: hostInput.trim() || safeId,
        sqliteBase64
      });
      setSelectedFile(null);
      setHostInput("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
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
            <div className="remotes-section-title">
              SSH Hosts ({unifiedHosts.length})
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

            {unifiedHosts.length === 0 ? (
              <div className="remotes-empty" style={{ marginTop: 10 }}>
                No remote hosts added yet.
              </div>
            ) : (
              <div className="remotes-host-list" style={{ marginTop: 10 }}>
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
                <div className="remotes-automation-title">
                  Antigravity Automation
                </div>
                <div className="remotes-field-hint">
                  Syncs saved hosts every 5 min with zero LLM tokens (requires SSH keys, no password prompts). Newly saved hosts wait for the next tick unless you click Run Now in Automations, and appear within 30s or on Refresh.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!onSetupAutomationInChat}
                onClick={() => onSetupAutomationInChat?.()}
              >
                Set Up Automation in Chat
              </button>
            </div>
          </div>

          <details className="remotes-modal-section remotes-advanced-details">
            <summary className="remotes-advanced-summary">
              Manual import &amp; CLI
            </summary>

            <div className="remotes-advanced-body">
              <div className="remotes-section-title">
                Import Snapshot (.sqlite)
              </div>
              <div className="remotes-import-grid">
                <label className="remotes-field">
                  <span className="remotes-field-label">Host label</span>
                  <input
                    type="text"
                    className="input-field input-field-sm"
                    placeholder="e.g. devbox or gpu-1"
                    value={hostInput}
                    onChange={(e) => {
                      setHostInput(e.target.value);
                      setFormError(null);
                    }}
                  />
                  {hostInput.trim() && (
                    <span
                      className="remotes-field-hint"
                      style={{
                        color: normalizedInput
                          ? "var(--txt-tertiary)"
                          : "var(--txt-danger)"
                      }}
                    >
                      {normalizedInput
                        ? `Will be stored as ${normalizedInput}.sqlite`
                        : 'Use letters, numbers, ".", "_", or "-" (not "local" or "all")'}
                    </span>
                  )}
                </label>

                <label className="remotes-field">
                  <span className="remotes-field-label">
                    Snapshot file (.sqlite)
                  </span>
                  <input
                    type="file"
                    accept=".sqlite,.db"
                    className="remotes-file-input"
                    onChange={handleFileChange}
                  />
                  {selectedFile && (
                    <span
                      className="remotes-field-hint tabular"
                      style={{
                        color:
                          selectedFile.size > MAX_UPLOAD_BYTES
                            ? "var(--txt-danger)"
                            : "var(--txt-tertiary)"
                      }}
                    >
                      {selectedFile.name} ({fmtBytes(selectedFile.size)})
                      {selectedFile.size > MAX_UPLOAD_BYTES
                        ? " — exceeds 32 MiB UI limit, use CLI sync below"
                        : ""}
                    </span>
                  )}
                </label>
              </div>

              {formError && (
                <div className="remotes-form-error" role="alert">
                  {formError}
                </div>
              )}

              <div style={{ marginTop: 10, marginBottom: 14 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={importing}
                  onClick={() => void handleImport()}
                >
                  {importing ? "Importing..." : "Import Snapshot"}
                </button>
              </div>

              <div className="remotes-section-title">CLI Sync</div>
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

              <div className="remotes-field-hint" style={{ marginTop: 12 }}>
                Snapshots directory: <code>{effectiveRemotesDir}</code>
              </div>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
};
