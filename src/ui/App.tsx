import React, { useCallback, useEffect, useRef, useState } from "react";
import { ALL_HOSTS_FILTER, isRemoteHost, makeProjectKey } from "../shared/hosts";
import { pathBaseName } from "../shared/paths";
import { CONVERSATIONS_PROJECT_PATH } from "../shared/projects";
import { getBillingPlanOption, isQuotaBillingPlan } from "../shared/pricing";
import { buildClientTimeRangeArgs } from "../shared/timeRange.js";
import type {
  ConversationDetail,
  DashboardData,
  ModelPricingRule,
  ProjectDetail,
  RemoteSyncMode,
  SavedRemoteHostConfig,
  StartConversationResult,
  TimeRangePreset,
  TroubleshootPromptOptions,
  UpdateCheckResult
} from "../shared/types";
import { ChatDetailView } from "./components/ChatDetail";
import {
  AllProjectsView,
  ProjectDetailView
} from "./components/ProjectOverview";
import { RemoteHostsModal } from "./components/RemoteHostsModal";
import { SettingsModal } from "./components/SettingsModal";
import { UpdatesModal } from "./components/UpdatesModal";
import { fmtRelativeAge } from "./format";
import {
  createHostBridge,
  type DashboardAction,
  type HostBridge,
  type ViewMode
} from "./hostBridge";

declare const __FLIGHT_RECORDER_VERSION__: string | undefined;

const APP_VERSION =
  typeof __FLIGHT_RECORDER_VERSION__ !== "undefined"
    ? __FLIGHT_RECORDER_VERSION__
    : "0.0.0-dev";

const AUTO_REFRESH_INTERVAL_MS = 30_000;
const RELATIVE_TIME_TICK_MS = 10_000;

export const AppRoot: React.FC = () => {
  const bridgeRef = useRef<HostBridge | null>(null);
  const receivedDashboardRef = useRef(false);
  const startingConvRef = useRef(false);

  const [connected, setConnected] = useState(false);
  const [canMessage, setCanMessage] = useState(false);
  const [canOpenConversation, setCanOpenConversation] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rescanning, setRescanning] = useState(false);
  const [savingPricing, setSavingPricing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>("projects");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [selectedProjectPath, setSelectedProjectPath] = useState<string | null>(
    null
  );
  const [selectedProjectHostId, setSelectedProjectHostId] = useState<string | null>(
    null
  );
  const [projectDetail, setProjectDetail] = useState<ProjectDetail | null>(null);
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | null
  >(null);
  const [initialChatStep, setInitialChatStep] = useState<number | null>(null);
  const [chatDetail, setChatDetail] = useState<ConversationDetail | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showRemotesModal, setShowRemotesModal] = useState(false);
  const [showUpdatesModal, setShowUpdatesModal] = useState(false);
  const [importingRemote, setImportingRemote] = useState(false);
  const [removingHostId, setRemovingHostId] = useState<string | null>(null);
  const [savingHostConfig, setSavingHostConfig] = useState(false);
  const [deletingConfigHostId, setDeletingConfigHostId] = useState<string | null>(
    null
  );
  const [openingRemotesDir, setOpeningRemotesDir] = useState(false);
  const [settingsFocusModel, setSettingsFocusModel] = useState<string | null>(
    null
  );
  const openSettings = useCallback((focusModel?: string) => {
    setSettingsFocusModel(focusModel?.trim() || null);
    setShowSettings(true);
  }, []);
  const closeSettings = useCallback(() => {
    setShowSettings(false);
    setSettingsFocusModel(null);
  }, []);
  const [hostFilter, setHostFilter] = useState<string>(ALL_HOSTS_FILTER);
  const hostFilterRef = useRef<string>(ALL_HOSTS_FILTER);
  const [timeRange, setTimeRange] = useState<TimeRangePreset>("7d");
  const timeRangeRef = useRef<TimeRangePreset>("7d");
  const [updatingRange, setUpdatingRange] = useState(false);
  const rangeReqIdRef = useRef(0);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [savingUpdatePref, setSavingUpdatePref] = useState(false);
  const [updateCheckError, setUpdateCheckError] = useState<string | null>(null);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const autoUpdateCheckedRef = useRef(false);
  const [lastScanAtMs, setLastScanAtMs] = useState<number | null>(null);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());
  const [autoRefreshing, setAutoRefreshing] = useState(false);

  const scanInFlightRef = useRef(false);
  const viewRef = useRef<ViewMode>(view);
  const selectedProjectPathRef = useRef<string | null>(selectedProjectPath);
  const selectedProjectHostIdRef = useRef<string | null>(selectedProjectHostId);
  const selectedConversationIdRef = useRef<string | null>(selectedConversationId);
  const showSettingsRef = useRef(showSettings);
  const showUpdatesModalRef = useRef(showUpdatesModal);
  const importingRemoteRef = useRef(importingRemote);
  const removingHostIdRef = useRef(removingHostId);
  const savingHostConfigRef = useRef(savingHostConfig);
  const deletingConfigHostIdRef = useRef(deletingConfigHostId);
  const savingPricingRef = useRef(savingPricing);
  const updatingRangeRef = useRef(updatingRange);
  const lastScanAtMsRef = useRef<number | null>(lastScanAtMs);

  viewRef.current = view;
  selectedProjectPathRef.current = selectedProjectPath;
  selectedProjectHostIdRef.current = selectedProjectHostId;
  selectedConversationIdRef.current = selectedConversationId;
  showSettingsRef.current = showSettings;
  showUpdatesModalRef.current = showUpdatesModal;
  importingRemoteRef.current = importingRemote;
  removingHostIdRef.current = removingHostId;
  savingHostConfigRef.current = savingHostConfig;
  deletingConfigHostIdRef.current = deletingConfigHostId;
  savingPricingRef.current = savingPricing;
  updatingRangeRef.current = updatingRange;
  lastScanAtMsRef.current = lastScanAtMs;

  const callAction = useCallback(
    async <T,>(
      action: DashboardAction,
      args: Record<string, unknown> = {}
    ): Promise<T> => {
      const bridge = bridgeRef.current;
      if (!bridge) {
        throw new Error("Flight Recorder host bridge not connected");
      }
      return bridge.callAction<T>(action, args);
    },
    []
  );

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const data = await callAction<DashboardData>("get_dashboard_data", {
        ...buildClientTimeRangeArgs(timeRangeRef.current),
        hostId: hostFilterRef.current
      });
      const ts = data?.generatedAtMs || Date.now();
      setDashboard(data);
      setLastScanAtMs(ts);
      setNowTickMs(Date.now());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [callAction]);

  const openProject = useCallback(
    async (projectPath: string, hostId?: string | null) => {
      try {
        setErrorMsg(null);
        setSelectedProjectPath(projectPath);
        const resolvedHostId = hostId?.trim() || null;
        setSelectedProjectHostId(resolvedHostId);
        setSelectedConversationId(null);
        setInitialChatStep(null);
        setChatDetail(null);
        setView("project");
        const detail = await callAction<ProjectDetail>("get_project_detail", {
          projectPath,
          ...(resolvedHostId ? { hostId: resolvedHostId } : {}),
          ...buildClientTimeRangeArgs(timeRangeRef.current)
        });
        setProjectDetail(detail);
        if (detail?.summary?.hostId) {
          setSelectedProjectHostId(detail.summary.hostId);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    },
    [callAction]
  );

  const openChat = useCallback(
    async (conversationId: string, highlightStep?: number | null) => {
      try {
        setErrorMsg(null);
        setSelectedConversationId(conversationId);
        setInitialChatStep(highlightStep ?? null);
        setView("chat");
        const detail = await callAction<ConversationDetail>("get_chat_detail", {
          conversationId
        });
        setChatDetail(detail);
        if (detail?.summary?.projectPath) {
          setSelectedProjectPath(detail.summary.projectPath);
          setSelectedProjectHostId(detail.summary.hostId ?? null);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    },
    [callAction]
  );

  useEffect(() => {
    const bridge = createHostBridge();
    bridgeRef.current = bridge;

    let cancelled = false;
    (async () => {
      try {
        const caps = await bridge.connect({
          onInitialPayload: (sc) => {
            if (sc.timeRange) {
              timeRangeRef.current = sc.timeRange;
              setTimeRange(sc.timeRange);
            }
            if (sc.dashboard) {
              receivedDashboardRef.current = true;
              if (sc.dashboard.timeRange?.preset) {
                timeRangeRef.current = sc.dashboard.timeRange.preset;
                setTimeRange(sc.dashboard.timeRange.preset);
              }
              const ts = sc.dashboard.generatedAtMs || Date.now();
              setDashboard(sc.dashboard);
              setLastScanAtMs(ts);
              setNowTickMs(Date.now());
              setLoading(false);
            }
            if (sc.selectedConversationId) {
              void openChat(sc.selectedConversationId);
            } else if (sc.selectedProjectPath) {
              void openProject(sc.selectedProjectPath, sc.selectedHostId);
            } else if (sc.initialView) {
              setView(sc.initialView);
            }
          }
        });
        if (cancelled) return;
        setConnected(true);
        setCanMessage(caps.canMessage);
        setCanOpenConversation(caps.canOpenConversation);

        if (!receivedDashboardRef.current) {
          void loadDashboard();
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      bridge.dispose();
    };
  }, [loadDashboard, openChat, openProject]);

  const runAutoRefresh = useCallback(async () => {
    if (!connected || scanInFlightRef.current) return;
    if (
      showSettingsRef.current ||
      importingRemoteRef.current ||
      Boolean(removingHostIdRef.current) ||
      savingHostConfigRef.current ||
      Boolean(deletingConfigHostIdRef.current) ||
      showUpdatesModalRef.current ||
      savingPricingRef.current ||
      updatingRangeRef.current
    ) {
      return;
    }
    if (
      typeof document !== "undefined" &&
      document.visibilityState !== "visible"
    ) {
      return;
    }

    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    scanInFlightRef.current = true;
    setAutoRefreshing(true);
    try {
      const res = await callAction<{
        stats: { transcriptsIndexed: number; hookEventsIngested: number };
        changed?: boolean;
        scannedAtMs?: number;
        dashboard?: DashboardData;
      }>("rescan_all", {
        ...rangeArgs,
        hostId: hostFilterRef.current,
        onlyIfChanged: true
      });

      const scanTs = res.scannedAtMs ?? res.dashboard?.generatedAtMs ?? Date.now();
      setLastScanAtMs(scanTs);
      setNowTickMs(Date.now());

      if (res.changed && res.dashboard) {
        setDashboard(res.dashboard);
        if (viewRef.current === "project" && selectedProjectPathRef.current) {
          const pDetail = await callAction<ProjectDetail>("get_project_detail", {
            projectPath: selectedProjectPathRef.current,
            ...(selectedProjectHostIdRef.current
              ? { hostId: selectedProjectHostIdRef.current }
              : {}),
            ...rangeArgs
          });
          setProjectDetail(pDetail);
        } else if (
          viewRef.current === "chat" &&
          selectedConversationIdRef.current
        ) {
          const cDetail = await callAction<ConversationDetail>("get_chat_detail", {
            conversationId: selectedConversationIdRef.current
          });
          setChatDetail(cDetail);
        }
      }
    } catch {
      // Periodic background refresh ignores transient errors; manual Rescan surfaces errors.
    } finally {
      scanInFlightRef.current = false;
      setAutoRefreshing(false);
    }
  }, [callAction, connected]);

  const hasDashboard = dashboard !== null;
  useEffect(() => {
    if (!connected || !hasDashboard) return;

    const refreshTimer = window.setInterval(() => {
      if (
        typeof document === "undefined" ||
        document.visibilityState === "visible"
      ) {
        void runAutoRefresh();
      }
    }, AUTO_REFRESH_INTERVAL_MS);

    const tickTimer = window.setInterval(() => {
      if (
        typeof document === "undefined" ||
        document.visibilityState === "visible"
      ) {
        setNowTickMs(Date.now());
      }
    }, RELATIVE_TIME_TICK_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      setNowTickMs(now);
      if (now - (lastScanAtMsRef.current ?? 0) >= AUTO_REFRESH_INTERVAL_MS) {
        void runAutoRefresh();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(refreshTimer);
      window.clearInterval(tickTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [connected, hasDashboard, runAutoRefresh]);

  const autoUpdateCheckEnabled = dashboard?.autoUpdateCheckEnabled === true;

  useEffect(() => {
    if (!connected || !hasDashboard || autoUpdateCheckedRef.current) return;
    autoUpdateCheckedRef.current = true;
    if (!autoUpdateCheckEnabled) return;
    let cancelled = false;

    void callAction<UpdateCheckResult>("check_update", { force: false })
      .then((res) => {
        if (cancelled) return;
        if (res.status === "update_available" && res.latestVersion) {
          setUpdateResult(res);
          setUpdateBannerDismissed(
            Boolean(res.dismissedVersion && res.dismissedVersion === res.latestVersion)
          );
        } else if (res.status === "up_to_date") {
          setUpdateResult(res);
        }
      })
      .catch(() => {
        // Automatic background update check silently ignores errors.
      });

    return () => {
      cancelled = true;
    };
  }, [autoUpdateCheckEnabled, callAction, connected, hasDashboard]);

  const handleRescan = async () => {
    if (scanInFlightRef.current) return;
    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    scanInFlightRef.current = true;
    try {
      setRescanning(true);
      setErrorMsg(null);
      const res = await callAction<{
        stats: {
          transcriptsIndexed: number;
          hookEventsIngested: number;
          remoteSnapshotsImported?: number;
        };
        scannedAtMs?: number;
        dashboard: DashboardData;
      }>("rescan_all", { ...rangeArgs, hostId: hostFilterRef.current });
      if (res.dashboard) setDashboard(res.dashboard);
      const scanTs = res.scannedAtMs ?? res.dashboard?.generatedAtMs ?? Date.now();
      setLastScanAtMs(scanTs);
      setNowTickMs(Date.now());
      if (view === "project" && selectedProjectPath) {
        const pDetail = await callAction<ProjectDetail>("get_project_detail", {
          projectPath: selectedProjectPath,
          ...(selectedProjectHostId ? { hostId: selectedProjectHostId } : {}),
          ...rangeArgs
        });
        setProjectDetail(pDetail);
      } else if (view === "chat" && selectedConversationId) {
        const cDetail = await callAction<ConversationDetail>("get_chat_detail", {
          conversationId: selectedConversationId
        });
        setChatDetail(cDetail);
      }
      const remoteCount = res.stats?.remoteSnapshotsImported ?? 0;
      const remoteNote =
        remoteCount > 0 ? `, ${remoteCount} remote snapshot(s)` : "";
      setStatusNotice(
        `Scanned: ${res.stats?.transcriptsIndexed ?? 0} updated chat(s), ${res.stats?.hookEventsIngested ?? 0} hook event(s)${remoteNote}.`
      );
      setTimeout(() => setStatusNotice(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      scanInFlightRef.current = false;
      setRescanning(false);
    }
  };

  const handleSavePricing = async (
    rules: ModelPricingRule[],
    billingPlan: DashboardData["billingPlan"]
  ) => {
    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    try {
      setSavingPricing(true);
      const res = await callAction<{ dashboard: DashboardData }>("update_pricing", {
        rules,
        billingPlan,
        hostId: hostFilterRef.current,
        ...rangeArgs
      });
      if (res.dashboard) setDashboard(res.dashboard);
      if (view === "project" && selectedProjectPath) {
        const pDetail = await callAction<ProjectDetail>("get_project_detail", {
          projectPath: selectedProjectPath,
          ...(selectedProjectHostId ? { hostId: selectedProjectHostId } : {}),
          ...rangeArgs
        });
        setProjectDetail(pDetail);
      } else if (view === "chat" && selectedConversationId) {
        const cDetail = await callAction<ConversationDetail>("get_chat_detail", {
          conversationId: selectedConversationId
        });
        setChatDetail(cDetail);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingPricing(false);
    }
  };

  const handleAssignProject = async (
    conversationId: string,
    projectPath: string
  ) => {
    try {
      const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
      const res = await callAction<{
        dashboard: DashboardData;
        chatDetail: ConversationDetail;
      }>("assign_project", {
        conversationId,
        projectPath,
        hostId: hostFilterRef.current,
        ...rangeArgs
      });
      if (res.dashboard) setDashboard(res.dashboard);
      if (res.chatDetail) {
        setChatDetail(res.chatDetail);
        setSelectedProjectPath(res.chatDetail.summary.projectPath);
        setSelectedProjectHostId(res.chatDetail.summary.hostId ?? null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTimeRangeChange = async (nextRange: TimeRangePreset) => {
    timeRangeRef.current = nextRange;
    setTimeRange(nextRange);
    setUpdatingRange(true);
    setErrorMsg(null);
    const reqId = ++rangeReqIdRef.current;
    const rangeArgs = buildClientTimeRangeArgs(nextRange);
    try {
      if (view === "project" && selectedProjectPath) {
        const [pDetail, dash] = await Promise.all([
          callAction<ProjectDetail>("get_project_detail", {
            projectPath: selectedProjectPath,
            ...(selectedProjectHostId ? { hostId: selectedProjectHostId } : {}),
            ...rangeArgs
          }),
          callAction<DashboardData>("get_dashboard_data", {
            ...rangeArgs,
            hostId: hostFilterRef.current,
            skipScan: true
          })
        ]);
        if (reqId === rangeReqIdRef.current) {
          setProjectDetail(pDetail);
          setDashboard(dash);
        }
      } else {
        const dash = await callAction<DashboardData>("get_dashboard_data", {
          ...rangeArgs,
          hostId: hostFilterRef.current,
          skipScan: true
        });
        if (reqId === rangeReqIdRef.current) {
          setDashboard(dash);
        }
      }
    } catch (err) {
      if (reqId === rangeReqIdRef.current) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (reqId === rangeReqIdRef.current) {
        setUpdatingRange(false);
      }
    }
  };

  const handleHostFilterChange = async (nextHostId: string) => {
    const resolved = nextHostId || ALL_HOSTS_FILTER;
    hostFilterRef.current = resolved;
    setHostFilter(resolved);
    setUpdatingRange(true);
    setErrorMsg(null);
    const reqId = ++rangeReqIdRef.current;
    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    try {
      const dash = await callAction<DashboardData>("get_dashboard_data", {
        ...rangeArgs,
        hostId: resolved,
        skipScan: true
      });
      if (reqId === rangeReqIdRef.current) {
        setDashboard(dash);
      }
    } catch (err) {
      if (reqId === rangeReqIdRef.current) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (reqId === rangeReqIdRef.current) {
        setUpdatingRange(false);
      }
    }
  };

  const handleImportRemoteSnapshot = async (input: {
    hostId: string;
    displayName: string;
    sqliteBase64: string;
  }) => {
    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    setImportingRemote(true);
    setErrorMsg(null);
    try {
      const res = await callAction<{
        host: { hostId: string; conversationCount: number };
        importedCount: number;
        dashboard: DashboardData;
      }>("import_remote_snapshot", {
        ...input,
        hostFilter: hostFilterRef.current,
        ...rangeArgs
      });
      if (res.dashboard) setDashboard(res.dashboard);
      setLastScanAtMs(Date.now());
      setNowTickMs(Date.now());
      setStatusNotice(
        `Imported "${res.host.hostId}" (${res.importedCount} conversation(s)).`
      );
      setTimeout(() => setStatusNotice(null), 4000);
    } finally {
      setImportingRemote(false);
    }
  };

  const handleRemoveRemoteHost = async (hostId: string) => {
    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    setRemovingHostId(hostId);
    setErrorMsg(null);
    try {
      const res = await callAction<{
        removedHostId: string;
        dashboard: DashboardData;
      }>("remove_remote_host", {
        hostId,
        hostFilter: hostFilterRef.current,
        ...rangeArgs
      });
      if (hostFilterRef.current === hostId) {
        hostFilterRef.current = ALL_HOSTS_FILTER;
        setHostFilter(ALL_HOSTS_FILTER);
      }
      if (
        view === "project" &&
        selectedProjectHostId === hostId
      ) {
        setView("projects");
        setSelectedProjectPath(null);
        setSelectedProjectHostId(null);
        setProjectDetail(null);
      } else if (
        view === "chat" &&
        chatDetail?.summary.hostId === hostId
      ) {
        setView("projects");
        setSelectedConversationId(null);
        setChatDetail(null);
      }
      if (res.dashboard) setDashboard(res.dashboard);
      setStatusNotice(`Removed remote host "${res.removedHostId}".`);
      setTimeout(() => setStatusNotice(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setRemovingHostId(null);
    }
  };

  const handleSaveRemoteHostConfig = async (input: {
    sshTarget: string;
    hostId?: string;
    mode: RemoteSyncMode;
  }) => {
    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    setSavingHostConfig(true);
    setErrorMsg(null);
    try {
      const res = await callAction<{
        saved: SavedRemoteHostConfig;
        dashboard: DashboardData;
      }>("save_remote_host_config", {
        ...input,
        hostFilter: hostFilterRef.current,
        ...rangeArgs
      });
      if (res.dashboard) setDashboard(res.dashboard);
      setStatusNotice(
        `Saved SSH host "${res.saved.hostId}" (${res.saved.sshTarget}). First sync runs on the next 5-min automation tick (or Run Now / CLI).`
      );
      setTimeout(() => setStatusNotice(null), 6000);
    } finally {
      setSavingHostConfig(false);
    }
  };

  const handleDeleteRemoteHostConfig = async (hostId: string) => {
    const rangeArgs = buildClientTimeRangeArgs(timeRangeRef.current);
    setDeletingConfigHostId(hostId);
    setErrorMsg(null);
    try {
      const res = await callAction<{
        removedHostId: string;
        dashboard: DashboardData;
      }>("delete_remote_host_config", {
        hostId,
        hostFilter: hostFilterRef.current,
        ...rangeArgs
      });
      if (res.dashboard) setDashboard(res.dashboard);
      setStatusNotice(
        `Stopped syncing "${res.removedHostId}". Historical data is preserved.`
      );
      setTimeout(() => setStatusNotice(null), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setDeletingConfigHostId(null);
    }
  };

  const handleOpenRemotesDir = async () => {
    setOpeningRemotesDir(true);
    try {
      const res = await callAction<{
        ok: boolean;
        path: string;
        error?: string;
      }>("open_remotes_dir", {});
      if (res?.ok) {
        setStatusNotice("Opened snapshots folder.");
        setTimeout(() => setStatusNotice(null), 3000);
      } else {
        const targetPath = res?.path || dashboard?.remotesDir || "";
        if (targetPath) {
          await handleCopyText(
            targetPath,
            "Could not open file manager — copied snapshots directory path to clipboard."
          );
        } else {
          setStatusNotice(
            res?.error || "Could not open snapshots directory in file manager."
          );
          setTimeout(() => setStatusNotice(null), 4000);
        }
      }
    } catch {
      const fallbackPath = dashboard?.remotesDir || "";
      if (fallbackPath) {
        await handleCopyText(
          fallbackPath,
          "Could not open file manager — copied snapshots directory path to clipboard."
        );
      } else {
        setStatusNotice("Could not open snapshots directory in file manager.");
        setTimeout(() => setStatusNotice(null), 4000);
      }
    } finally {
      setOpeningRemotesDir(false);
    }
  };

  const handleSetupAutomationInChat = () => {
    const savedHosts = dashboard?.savedRemoteHosts ?? [];
    const scriptPath = dashboard?.syncScriptPath;
    const remotesDir = dashboard?.remotesDir;
    const hostsSummary =
      savedHosts.length > 0
        ? `Saved SSH host(s): ${savedHosts
            .map((h) => `${h.hostId} (${h.sshTarget}, mode=${h.mode})`)
            .join(", ")}.`
        : "No SSH hosts are saved yet — ask me for my SSH host target(s) before or after creating the automation.";
    const pathHints: string[] = [];
    if (scriptPath) pathHints.push(`Detected sync script path: ${scriptPath}`);
    if (remotesDir) pathHints.push(`Detected snapshots directory: ${remotesDir}`);
    const prompt = [
      "Set up the Flight Recorder Remote Sync native Antigravity Automation (ID: flight-recorder-remote-sync) for my machine.",
      hostsSummary,
      ...pathHints,
      "Detect all paths dynamically for my OS, stable Node binary, timezone, and Flight Recorder data directory (do not hardcode macOS paths).",
      "Keep the automation disabled by default (never edit config.json or auto-enable it) and show the Automation card so I can enable it and test with Run Now."
    ].join("\n\n");
    setShowRemotesModal(false);
    void handleTroubleshootPrompt(prompt, {
      title: "Set up Flight Recorder Remote SSH Automation"
    });
  };

  const handleOpenFileInAuxPane = async (filePath: string) => {
    const bridge = bridgeRef.current;
    if (!bridge) return;
    const res = await bridge.openFileInAuxPane(filePath);
    if (!res.ok) {
      setStatusNotice(
        res.reason ?? "File viewer side pane is unavailable in this view."
      );
      setTimeout(() => setStatusNotice(null), 3000);
    }
  };

  const handleOpenConversation = async (conversationId: string) => {
    const bridge = bridgeRef.current;
    if (!bridge) return;
    const res = await bridge.openConversation(conversationId);
    if (!res.ok) {
      setStatusNotice(
        res.reason ?? "Opening conversations directly is unavailable in this view."
      );
      setTimeout(() => setStatusNotice(null), 3000);
    }
  };

  const sendOrCopyPrompt = async (
    prompt: string,
    sentNotice = "Sent troubleshooting request to agent.",
    copiedNotice = "Copied troubleshooting prompt to clipboard."
  ) => {
    const bridge = bridgeRef.current;
    if (bridge && canMessage) {
      try {
        const sent = await bridge.sendMessage(prompt);
        if (sent) {
          setStatusNotice(sentNotice);
          setTimeout(() => setStatusNotice(null), 3500);
          return;
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(prompt);
        setStatusNotice(copiedNotice);
        setTimeout(() => setStatusNotice(null), 3500);
      }
    } catch {
      setStatusNotice("Unable to copy prompt automatically.");
      setTimeout(() => setStatusNotice(null), 3500);
    }
  };

  const canStartConversation = Boolean(dashboard?.canStartConversation);

  const handleTroubleshootPrompt = async (
    prompt: string,
    options?: TroubleshootPromptOptions
  ) => {
    if (canStartConversation) {
      if (startingConvRef.current) return;
      startingConvRef.current = true;
      setStatusNotice("Starting new conversation...");
      try {
        const res = await callAction<StartConversationResult>(
          "start_conversation",
          {
            prompt,
            ...(options?.title ? { title: options.title } : {}),
            ...(options?.sourceConversationId
              ? { sourceConversationId: options.sourceConversationId }
              : {}),
            ...(options?.projectPath
              ? { projectPath: options.projectPath }
              : {})
          }
        );
        if (res?.conversationId) {
          if (bridgeRef.current && canOpenConversation) {
            await bridgeRef.current.openConversation(res.conversationId);
          }
          setStatusNotice(
            canOpenConversation
              ? "Started new conversation with agent."
              : "Started new conversation — open it from the sidebar."
          );
          setTimeout(() => setStatusNotice(null), 4000);
          return;
        }
      } catch {
        await sendOrCopyPrompt(
          prompt,
          "Sent troubleshooting request to agent.",
          "Could not start a new conversation automatically — copied question to clipboard."
        );
        return;
      } finally {
        startingConvRef.current = false;
      }
    }

    await sendOrCopyPrompt(prompt);
  };

  const handleCopyText = async (text: string, notice: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusNotice(notice);
        setTimeout(() => setStatusNotice(null), 3500);
        return;
      }
    } catch {
      // Fall through to status notice
    }
    setStatusNotice("Unable to copy automatically.");
    setTimeout(() => setStatusNotice(null), 3500);
  };

  const handleOpenRepoLink = async (url: string) => {
    const bridge = bridgeRef.current;
    if (bridge) {
      const opened = await bridge.openExternalLink(url);
      if (opened) return;
    }
    await handleCopyText(url, "Copied link to clipboard.");
  };

  const handleCheckUpdate = async () => {
    try {
      setCheckingUpdate(true);
      setUpdateCheckError(null);
      const res = await callAction<UpdateCheckResult>("check_update", {
        force: true
      });
      if (res.status === "update_available") {
        setUpdateResult(res);
        setUpdateBannerDismissed(false);
        setUpdateCheckError(null);
      } else if (res.status === "up_to_date") {
        setUpdateResult(res);
        setUpdateBannerDismissed(false);
        setUpdateCheckError(null);
      } else {
        const msg = res.message ?? "Could not reach GitHub.";
        setUpdateCheckError(msg);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (/404|not found/i.test(errMsg)) {
        setUpdateCheckError(
          "Flight Recorder needs a reload — toggle Flight Recorder off/on in Customizations (or restart Antigravity) and try again."
        );
      } else {
        setUpdateCheckError(errMsg);
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleToggleAutoUpdateCheck = async (enabled: boolean) => {
    setSavingUpdatePref(true);
    setUpdateCheckError(null);
    try {
      const res = await callAction<{
        ok: true;
        autoUpdateCheckEnabled: boolean;
      }>("set_update_preferences", {
        autoUpdateCheckEnabled: enabled
      });
      setDashboard((prev) =>
        prev
          ? { ...prev, autoUpdateCheckEnabled: res.autoUpdateCheckEnabled }
          : prev
      );
      if (res.autoUpdateCheckEnabled && !updateResult) {
        void callAction<UpdateCheckResult>("check_update", { force: false })
          .then((checkRes) => {
            if (checkRes.status === "update_available" && checkRes.latestVersion) {
              setUpdateResult(checkRes);
              setUpdateBannerDismissed(
                Boolean(
                  checkRes.dismissedVersion &&
                    checkRes.dismissedVersion === checkRes.latestVersion
                )
              );
            } else if (checkRes.status === "up_to_date") {
              setUpdateResult(checkRes);
            }
          })
          .catch(() => {
            // Silently ignore errors from background check triggered on opt-in.
          });
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (/404|not found/i.test(errMsg)) {
        setUpdateCheckError(
          "Flight Recorder needs a reload — toggle Flight Recorder off/on in Customizations (or restart Antigravity) and try again."
        );
      } else {
        setUpdateCheckError(`Could not save update preference: ${errMsg}`);
      }
    } finally {
      setSavingUpdatePref(false);
    }
  };

  const handleDismissUpdate = () => {
    setUpdateBannerDismissed(true);
    const version = updateResult?.latestVersion;
    if (version) {
      void callAction("dismiss_update", { version }).catch(() => {
        // Best-effort persistence; banner remains dismissed for this session.
      });
    }
  };

  const hasUpdateAvailable =
    updateResult?.status === "update_available" &&
    Boolean(updateResult.latestVersion);

  const projectLabel =
    projectDetail?.summary.projectName ??
    (selectedProjectPath
      ? pathBaseName(selectedProjectPath) || selectedProjectPath
      : null);
  const activePlanOption = getBillingPlanOption(dashboard?.billingPlan);
  const isQuotaPlan = isQuotaBillingPlan(dashboard?.billingPlan);

  return (
    <div className="app-shell" data-app-version={APP_VERSION}>
      <header className="topbar">
        <div className="topbar-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="4" width="10" height="4" rx="1.5" fill="var(--chart-model)" />
            <rect x="7" y="10" width="14" height="4" rx="1.5" fill="var(--chart-cache)" />
            <rect x="4" y="16" width="9" height="4" rx="1.5" fill="var(--chart-skill)" />
          </svg>
          <strong style={{ fontSize: 14 }}>Flight Recorder</strong>
          <span className="app-version" title={`Flight Recorder v${APP_VERSION}`}>
            v{APP_VERSION}
          </span>

          <span style={{ color: "var(--txt-tertiary)" }}>/</span>
          <button
            type="button"
            className={`breadcrumb-btn ${view === "projects" ? "active" : ""}`}
            onClick={() => setView("projects")}
          >
            All Projects
          </button>

          {selectedProjectPath && view !== "projects" && (
            <>
              <span style={{ color: "var(--txt-tertiary)" }}>/</span>
              <button
                type="button"
                className={`breadcrumb-btn ${view === "project" ? "active" : ""}`}
                onClick={() =>
                  void openProject(selectedProjectPath, selectedProjectHostId)
                }
              >
                {projectLabel}
              </button>
              {isRemoteHost(selectedProjectHostId ?? projectDetail?.summary.hostId) && (
                <span className="badge badge-host">
                  SSH · {selectedProjectHostId ?? projectDetail?.summary.hostId}
                </span>
              )}
            </>
          )}

          {selectedConversationId && view === "chat" && (
            <>
              <span style={{ color: "var(--txt-tertiary)" }}>/</span>
              <button
                type="button"
                className="breadcrumb-btn active truncate"
                style={{ maxWidth: 200 }}
              >
                {chatDetail?.summary.title ?? selectedConversationId.slice(0, 8)}
              </button>
            </>
          )}
        </div>

        <div className="topbar-actions">
          {(rescanning || autoRefreshing || lastScanAtMs !== null) && (
            <span
              className="last-scan-meta tabular"
              title={
                lastScanAtMs
                  ? `Last scan: ${new Date(lastScanAtMs).toLocaleTimeString()} · Auto-refreshes every 30s while visible`
                  : "Scanning transcripts & hooks…"
              }
            >
              {rescanning || autoRefreshing
                ? "Scanning…"
                : `Last scan: ${fmtRelativeAge(lastScanAtMs, nowTickMs)}`}
            </span>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => void handleRescan()}
            disabled={!connected || rescanning}
          >
            {rescanning ? "Scanning..." : "Rescan"}
          </button>
          <button
            type="button"
            className="btn topbar-remotes-btn"
            title={(() => {
              const bad = Array.from(
                new Set([
                  ...(dashboard?.remoteHosts ?? [])
                    .filter(
                      (h) =>
                        h.syncStatus === "unreachable" ||
                        h.syncStatus === "error" ||
                        Boolean(h.lastError)
                    )
                    .map((h) => h.hostId),
                  ...Object.entries(dashboard?.remoteSyncStatuses ?? {})
                    .filter(
                      ([, st]) => st.status === "unreachable" || st.status === "error"
                    )
                    .map(([id]) => id)
                ])
              );
              return bad.length > 0
                ? `Remote host warning (${bad.join(", ")}) — click to inspect`
                : "Manage and import remote SSH host snapshots";
            })()}
            onClick={() => setShowRemotesModal(true)}
            disabled={!dashboard}
          >
            {((dashboard?.remoteHosts ?? []).some(
              (h) =>
                h.syncStatus === "unreachable" ||
                h.syncStatus === "error" ||
                Boolean(h.lastError)
            ) ||
              Object.values(dashboard?.remoteSyncStatuses ?? {}).some(
                (st) => st.status === "unreachable" || st.status === "error"
              )) && (
              <span className="host-status-dot is-error" aria-hidden="true" />
            )}
            {(dashboard?.remoteHosts?.length ?? 0) > 0
              ? `Remotes (${dashboard!.remoteHosts!.length})`
              : "Remotes"}
          </button>
          <button
            type="button"
            className="btn"
            title={
              isQuotaPlan
                ? `${activePlanOption.label} — click to change billing plan or inspect model USD rates`
                : "Billing plan & model USD pricing settings"
            }
            onClick={() => openSettings()}
            disabled={!dashboard}
          >
            {isQuotaPlan ? `Plan: ${activePlanOption.shortLabel}` : "Pricing"}
          </button>
          <button
            type="button"
            className={hasUpdateAvailable ? "btn btn-update-available" : "btn"}
            title={
              hasUpdateAvailable
                ? `Update available: v${updateResult!.currentVersion} → v${updateResult!.latestVersion} (click to view or manage update checks)`
                : !autoUpdateCheckEnabled
                  ? "Manual update checks only (automatic daily checks are off — click to check now or enable)"
                  : "Automatic daily update checks are on — click to view status or check now"
            }
            onClick={() => {
              setUpdateCheckError(null);
              setShowUpdatesModal(true);
            }}
            disabled={!connected}
          >
            {checkingUpdate ? "Checking..." : "Updates"}
            {!checkingUpdate && hasUpdateAvailable ? (
              <span className="update-dot" aria-hidden="true" />
            ) : !checkingUpdate && !autoUpdateCheckEnabled ? (
              <span className="update-mode-pill">Manual</span>
            ) : null}
          </button>
        </div>
      </header>

      {statusNotice && (
        <div
          style={{
            marginTop: 8,
            padding: "6px 10px",
            borderRadius: 6,
            background: "var(--bg-info)",
            border: "1px solid color-mix(in oklab, var(--txt-info) 28%, var(--bdr-secondary))",
            color: "var(--txt-info)",
            fontSize: 12
          }}
        >
          {statusNotice}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            marginTop: 8,
            padding: "8px 10px",
            borderRadius: 6,
            background: "var(--bg-danger)",
            border: "1px solid color-mix(in oklab, var(--txt-danger) 28%, var(--bdr-secondary))",
            color: "var(--txt-danger)",
            fontSize: 12
          }}
        >
          {errorMsg}
        </div>
      )}

      {updateResult?.status === "update_available" && !updateBannerDismissed && (
        <div className="update-banner" role="status">
          <div className="update-banner-head">
            <strong>
              Update available: v{updateResult.currentVersion} → v
              {updateResult.latestVersion}
            </strong>
            <div className="update-banner-actions">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  void handleOpenRepoLink(
                    updateResult.releaseUrl ?? updateResult.repoUrl
                  )
                }
              >
                {updateResult.releaseUrl &&
                updateResult.releaseUrl !== updateResult.repoUrl
                  ? "View Release"
                  : "View on GitHub"}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleDismissUpdate}
              >
                Dismiss
              </button>
            </div>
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
                      void handleCopyText(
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
        </div>
      )}

      {loading && !dashboard ? (
        <div style={{ padding: "28px 12px", color: "var(--txt-secondary)" }}>
          Scanning Antigravity transcripts and lifecycle hooks...
        </div>
      ) : dashboard ? (
        <>
          {view === "projects" && (
            <AllProjectsView
              dashboard={dashboard}
              billingPlan={dashboard.billingPlan ?? "payg"}
              hostFilter={hostFilter}
              canSendMessage={canMessage}
              canStartConversation={canStartConversation}
              timeRange={timeRange}
              updatingRange={updatingRange}
              onTimeRangeChange={(next) => void handleTimeRangeChange(next)}
              onHostFilterChange={(next) => void handleHostFilterChange(next)}
              onSelectProject={(p, hId) => void openProject(p, hId)}
              onSelectChat={(id, stepIdx) => void openChat(id, stepIdx)}
              onOpenConversation={
                canOpenConversation
                  ? (id) => void handleOpenConversation(id)
                  : undefined
              }
              onOpenSettings={openSettings}
              onOpenRemotes={() => setShowRemotesModal(true)}
              onTroubleshootPrompt={handleTroubleshootPrompt}
              onOpenExternalUrl={(url) => void handleOpenRepoLink(url)}
              onCopyText={(text, notice) => void handleCopyText(text, notice)}
            />
          )}

          {view === "project" && projectDetail && (
            <ProjectDetailView
              key={makeProjectKey(
                projectDetail.summary.projectPath,
                projectDetail.summary.hostId
              )}
              detail={projectDetail}
              pricingRules={dashboard.pricingRules}
              billingPlan={dashboard.billingPlan ?? "payg"}
              modelSignals={dashboard.modelSignals}
              latestGlobalActivityMs={dashboard.latestGlobalActivityMs}
              canSendMessage={canMessage}
              canStartConversation={canStartConversation}
              timeRange={timeRange}
              updatingRange={updatingRange}
              onTimeRangeChange={(next) => void handleTimeRangeChange(next)}
              onSelectChat={(id, stepIdx) => void openChat(id, stepIdx)}
              onOpenConversation={
                canOpenConversation
                  ? (id) => void handleOpenConversation(id)
                  : undefined
              }
              onOpenFile={handleOpenFileInAuxPane}
              onOpenSettings={() => openSettings()}
              onTroubleshootPrompt={handleTroubleshootPrompt}
              onOpenExternalUrl={(url) => void handleOpenRepoLink(url)}
              onCopyText={(text, notice) => void handleCopyText(text, notice)}
            />
          )}

          {view === "chat" && chatDetail && (
            <ChatDetailView
              key={chatDetail.summary.conversationId}
              detail={chatDetail}
              pricingRules={dashboard.pricingRules}
              billingPlan={dashboard.billingPlan ?? "payg"}
              modelSignals={dashboard.modelSignals}
              latestGlobalActivityMs={dashboard.latestGlobalActivityMs}
              knownProjects={Array.from(
                new Set([
                  ...dashboard.projects.map((p) => p.projectPath),
                  CONVERSATIONS_PROJECT_PATH
                ])
              )}
              canSendMessage={canMessage}
              canStartConversation={canStartConversation}
              initialHighlightStep={initialChatStep}
              onAssignProject={handleAssignProject}
              onSelectChat={(id, stepIdx) => void openChat(id, stepIdx)}
              onOpenConversation={
                canOpenConversation
                  ? (id) => void handleOpenConversation(id)
                  : undefined
              }
              onOpenSettings={() => openSettings()}
              onTroubleshootPrompt={handleTroubleshootPrompt}
              onOpenExternalUrl={(url) => void handleOpenRepoLink(url)}
              onCopyText={(text, notice) => void handleCopyText(text, notice)}
            />
          )}
        </>
      ) : null}

      {showSettings && dashboard && (
        <SettingsModal
          rules={dashboard.pricingRules}
          billingPlan={dashboard.billingPlan ?? "payg"}
          unpricedModels={dashboard.unpricedModels}
          focusModel={settingsFocusModel}
          modelSignals={dashboard.modelSignals}
          latestGlobalActivityMs={dashboard.latestGlobalActivityMs}
          saving={savingPricing}
          onClose={closeSettings}
          onSave={handleSavePricing}
          onOpenExternalUrl={(url) => void handleOpenRepoLink(url)}
        />
      )}

      {showRemotesModal && dashboard && (
        <RemoteHostsModal
          remoteHosts={dashboard.remoteHosts ?? []}
          savedRemoteHosts={dashboard.savedRemoteHosts ?? []}
          remoteSyncStatuses={dashboard.remoteSyncStatuses}
          remotesDir={dashboard.remotesDir}
          syncScriptPath={dashboard.syncScriptPath}
          importing={importingRemote}
          removingHostId={removingHostId}
          savingHostConfig={savingHostConfig}
          deletingConfigHostId={deletingConfigHostId}
          openingRemotesDir={openingRemotesDir}
          rescanning={rescanning}
          nowTickMs={nowTickMs}
          onClose={() => setShowRemotesModal(false)}
          onRescan={handleRescan}
          onOpenRemotesDir={handleOpenRemotesDir}
          onImportSnapshot={handleImportRemoteSnapshot}
          onRemoveHost={handleRemoveRemoteHost}
          onSaveHostConfig={handleSaveRemoteHostConfig}
          onDeleteHostConfig={handleDeleteRemoteHostConfig}
          onSetupAutomationInChat={handleSetupAutomationInChat}
          onCopyText={(text, notice) => void handleCopyText(text, notice)}
        />
      )}

      {showUpdatesModal && (
        <UpdatesModal
          currentVersion={APP_VERSION}
          updateResult={updateResult}
          checking={checkingUpdate}
          autoCheckEnabled={autoUpdateCheckEnabled}
          savingPref={savingUpdatePref}
          errorText={updateCheckError}
          nowTickMs={nowTickMs}
          onClose={() => setShowUpdatesModal(false)}
          onCheckNow={() => void handleCheckUpdate()}
          onToggleAutoCheck={(enabled) =>
            void handleToggleAutoUpdateCheck(enabled)
          }
          onOpenExternalUrl={(url) => void handleOpenRepoLink(url)}
          onCopyText={(text, notice) => void handleCopyText(text, notice)}
        />
      )}
    </div>
  );
};
