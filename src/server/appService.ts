import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  ALL_HOSTS_FILTER,
  formatHostLabel,
  isRemoteHost,
  LOCAL_HOST_ID,
  normalizeHostId
} from "../shared/hosts.js";
import { normalizeBillingPlanId } from "../shared/pricing.js";
import { isVirtualProjectPath } from "../shared/projects.js";
import type {
  ConversationDetail,
  DashboardData,
  ModelPricingRule,
  ProjectDetail,
  RemoteImportResult,
  SavedRemoteHostConfig,
  StartConversationResult,
  TimeRangePreset,
  UpdateCheckResult
} from "../shared/types.js";
import {
  buildConversationDetail,
  buildDashboardData,
  buildProjectDetail
} from "./analytics.js";
import {
  canUseConversationService,
  createAntigravityConversation,
  fetchConversationProjectMeta,
  type ConversationProjectMeta,
  type CreateConversationInput,
  type SidebarConversationTitle
} from "./conversationTitles.js";
import type { TrackerDatabase } from "./db.js";
import {
  deleteRemoteHostConfig,
  deleteRemoteSyncStatus,
  getRemotesDir,
  getRemoteSyncStatusMtimeMs,
  ingestRemoteSnapshots,
  isValidSqliteHeader,
  loadRemoteSyncStatuses,
  loadSavedRemoteHostConfigs,
  MAX_UPLOAD_DECODED_BYTES,
  removeRemoteSnapshotFile,
  saveRemoteHostConfig,
  writeRemoteSnapshotFile
} from "./remoteSnapshots.js";
import { runScan, type BrainRootConfig, type ScanStats } from "./scanner.js";
import { checkForUpdate, type UpdateCheckStore } from "./updateCheck.js";

export const SIDECAR_ID = "flight-recorder/dashboard";

export const timeRangeSchema = z
  .enum(["5h", "today", "7d", "30d", "all"])
  .optional();
export const billingPlanSchema = z
  .enum(["payg", "google_ai", "enterprise", "free", "pro", "ultra_5x", "ultra_20x"])
  .transform((val) => normalizeBillingPlanId(val))
  .optional();
export const sinceMsSchema = z.number().finite().positive().nullable().optional();

export const pricingRuleSchema = z.object({
  id: z.string().min(1).max(160),
  pattern: z.string().min(1).max(160),
  label: z.string().min(1).max(160),
  inputPer1M: z.number().finite().min(0).max(100_000),
  cacheReadPer1M: z.number().finite().min(0).max(100_000),
  outputPer1M: z.number().finite().min(0).max(100_000),
  enabled: z.boolean(),
  retired: z.boolean().optional()
});

export const hostIdSchema = z.string().max(64).optional();

export const dashboardQueryShape = {
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  skipScan: z.boolean().optional(),
  hostId: hostIdSchema
};
export const DashboardQuerySchema = z.object(dashboardQueryShape);

export const projectDetailQueryShape = {
  projectPath: z.string().min(1).max(2048),
  hostId: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
};
export const ProjectDetailQuerySchema = z.object(projectDetailQueryShape);

export const chatDetailQueryShape = {
  conversationId: z.string().min(1).max(256)
};
export const ChatDetailQuerySchema = z.object(chatDetailQueryShape);

export const rescanQueryShape = {
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  onlyIfChanged: z.boolean().optional(),
  hostId: hostIdSchema
};
export const RescanQuerySchema = z.object(rescanQueryShape);

export const updatePricingShape = {
  rules: z.array(pricingRuleSchema).max(100),
  billingPlan: billingPlanSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  hostId: hostIdSchema
};
export const UpdatePricingSchema = z.object(updatePricingShape);

export const assignProjectShape = {
  conversationId: z.string().min(1).max(128),
  projectPath: z.string().max(1024),
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  hostId: hostIdSchema
};
export const AssignProjectSchema = z.object(assignProjectShape);

export const importRemoteSnapshotShape = {
  hostId: z.string().trim().min(1).max(80),
  displayName: z.string().trim().max(80).optional(),
  sqliteBase64: z.string().min(1).max(45_000_000),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
};
export const ImportRemoteSnapshotSchema = z.object(importRemoteSnapshotShape);

export const removeRemoteHostShape = {
  hostId: z.string().trim().min(1).max(80),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
};
export const RemoveRemoteHostSchema = z.object(removeRemoteHostShape);

export const saveRemoteHostConfigShape = {
  sshTarget: z.string().trim().min(1).max(256),
  hostId: z.string().trim().max(80).optional(),
  mode: z.enum(["auto", "raw", "sqlite"]).optional(),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
};
export const SaveRemoteHostConfigSchema = z.object(saveRemoteHostConfigShape);

export const deleteRemoteHostConfigShape = {
  hostId: z.string().trim().min(1).max(80),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
};
export const DeleteRemoteHostConfigSchema = z.object(deleteRemoteHostConfigShape);

export const CheckUpdateSchema = z.object({
  force: z.boolean().optional()
});

export const DismissUpdateSchema = z.object({
  version: z.string().trim().min(1).max(64)
});

export const UpdatePreferencesSchema = z.object({
  autoUpdateCheckEnabled: z.boolean()
});

function createDbUpdateCheckStore(db: TrackerDatabase): UpdateCheckStore {
  return {
    getCache: () => db.getUpdateCheckCache(),
    saveCache: (entry) => db.saveUpdateCheckCache(entry),
    getErrorAtMs: () => db.getUpdateCheckErrorAtMs(),
    saveErrorAtMs: (tsMs) => db.saveUpdateCheckErrorAtMs(tsMs),
    getDismissedVersion: () => db.getDismissedUpdateVersion(),
    saveDismissedVersion: (version) => db.saveDismissedUpdateVersion(version),
    isAutoCheckEnabled: () => db.getAutoUpdateCheckEnabled()
  };
}

export function resolveSyncScriptPath(pluginRoot?: string): string {
  if (pluginRoot && pluginRoot.trim()) {
    return path.join(path.resolve(pluginRoot), "scripts", "sync-remote.mjs");
  }
  return path.resolve(import.meta.dirname, "..", "..", "scripts", "sync-remote.mjs");
}

export const startConversationShape = {
  prompt: z.string().trim().min(1).max(16_000),
  title: z.string().trim().max(160).optional(),
  sourceConversationId: z.string().trim().max(256).optional(),
  projectPath: z.string().trim().max(2048).optional()
};
export const StartConversationSchema = z.object(startConversationShape);

export interface TrackerServerContext {
  db: TrackerDatabase;
  dataDir: string;
  uiHtmlPath?: string;
  pluginRoot?: string;
  brainRoots?: BrainRootConfig[];
  eventsPath?: string;
  fetchSidebarTitles?: () => Promise<Map<string, SidebarConversationTitle>>;
  createConversation?: (
    input: CreateConversationInput
  ) => Promise<{ conversationId: string; title: string | null }>;
  fetchConversationMeta?: (
    conversationId: string
  ) => Promise<ConversationProjectMeta | null>;
  openDirectory?: (dirPath: string) => Promise<{ ok: boolean; error?: string }>;
}

export function buildOpenDirectoryCommand(
  dirPath: string,
  platform: NodeJS.Platform = process.platform
): { command: string; args: string[]; detached: boolean } {
  if (platform === "darwin") {
    return { command: "open", args: [dirPath], detached: false };
  }
  if (platform === "win32") {
    return { command: "explorer.exe", args: [dirPath], detached: true };
  }
  return { command: "xdg-open", args: [dirPath], detached: true };
}

export async function openDirectoryInOs(
  dirPath: string,
  opts: {
    platform?: NodeJS.Platform;
    spawnImpl?: typeof spawn;
    timeoutMs?: number;
  } = {}
): Promise<{ ok: boolean; error?: string }> {
  const target = path.resolve(dirPath);
  try {
    if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
      return { ok: false, error: `Directory does not exist: ${target}` };
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }

  const platform = opts.platform ?? process.platform;
  const spawnImpl = opts.spawnImpl ?? spawn;
  const timeoutMs = opts.timeoutMs ?? 4_000;
  const { command, args, detached } = buildOpenDirectoryCommand(target, platform);

  return new Promise<{ ok: boolean; error?: string }>((resolve) => {
    let settled = false;
    const finish = (result: { ok: boolean; error?: string }) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    try {
      if (detached) {
        const child = spawnImpl(command, args, {
          shell: false,
          windowsHide: true,
          stdio: "ignore",
          detached: true
        });
        child.once("error", (err) => {
          finish({ ok: false, error: err.message });
        });
        child.once("spawn", () => {
          try {
            child.unref();
          } catch {
            // Ignore unref failures on mocked/non-ref handles.
          }
          finish({ ok: true });
        });
        return;
      }

      const child = spawnImpl(command, args, {
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "ignore", "pipe"]
      });
      let stderr = "";
      const timer = setTimeout(() => {
        finish({ ok: true });
      }, timeoutMs);
      timer.unref?.();

      child.stderr?.on("data", (chunk: Buffer | string) => {
        if (Buffer.byteLength(stderr, "utf8") >= 2048) return;
        const text = typeof chunk === "string" ? chunk : chunk.toString("utf8");
        stderr += text.slice(0, 2048);
      });
      child.once("error", (err) => {
        clearTimeout(timer);
        finish({ ok: false, error: err.message });
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        if (code === 0) {
          finish({ ok: true });
        } else {
          finish({
            ok: false,
            error: stderr.trim() || `Could not open folder (exit ${code ?? "unknown"}).`
          });
        }
      });
    } catch (err) {
      finish({
        ok: false,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  });
}

export class AppServiceError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AppServiceError";
    this.statusCode = statusCode;
  }
}

export function readUiHtml(uiHtmlPath: string): string {
  const overridePath = process.env.FLIGHT_RECORDER_APP_HTML;
  const target =
    overridePath && overridePath.trim() ? overridePath.trim() : uiHtmlPath;
  if (fs.existsSync(target)) {
    const html = fs.readFileSync(target, "utf8");
    if (html.trim().length > 0) return html;
  }
  return `<!doctype html><html><body style="font-family:system-ui;padding:16px"><h3>Flight Recorder</h3><p>UI bundle not found at ${target}. Run <code>npm run build</code>.</p></body></html>`;
}

export function buildSidecarDeepLink(params: {
  view?: "projects" | "project" | "chat";
  projectPath?: string | null;
  hostId?: string | null;
  conversationId?: string | null;
  timeRange?: TimeRangePreset;
}): string {
  const qs = new URLSearchParams();
  if (params.view && params.view !== "projects") {
    qs.set("view", params.view);
  }
  if (params.projectPath) {
    qs.set("targetProjectPath", params.projectPath);
  }
  if (isRemoteHost(params.hostId)) {
    qs.set("targetHostId", params.hostId!);
  }
  if (params.conversationId) {
    qs.set("targetConversationId", params.conversationId);
  }
  if (params.timeRange && params.timeRange !== "all") {
    qs.set("timeRange", params.timeRange);
  }
  const query = qs.toString();
  return query ? `sidecar://${SIDECAR_ID}/?${query}` : `sidecar://${SIDECAR_ID}/`;
}

export interface RescanResult {
  stats: ScanStats;
  changed: boolean;
  scannedAtMs: number;
  dashboard?: DashboardData;
}

export interface TrackerAppService {
  scanNow(): Promise<ScanStats>;
  getDashboardData(
    input?: z.infer<typeof DashboardQuerySchema>
  ): Promise<DashboardData>;
  getProjectDetail(
    input: z.infer<typeof ProjectDetailQuerySchema>
  ): Promise<ProjectDetail>;
  getChatDetail(
    input: z.infer<typeof ChatDetailQuerySchema>
  ): Promise<ConversationDetail>;
  rescanAll(input?: z.infer<typeof RescanQuerySchema>): Promise<RescanResult>;
  updatePricing(
    input: z.infer<typeof UpdatePricingSchema>
  ): Promise<{ dashboard: DashboardData }>;
  assignProject(
    input: z.infer<typeof AssignProjectSchema>
  ): Promise<{ dashboard: DashboardData; chatDetail: ConversationDetail | null }>;
  checkUpdate(
    input?: z.infer<typeof CheckUpdateSchema>
  ): Promise<UpdateCheckResult>;
  dismissUpdate(
    input: z.infer<typeof DismissUpdateSchema>
  ): Promise<{ ok: true; dismissedVersion: string }>;
  setUpdatePreferences(
    input: z.infer<typeof UpdatePreferencesSchema>
  ): Promise<{ ok: true; autoUpdateCheckEnabled: boolean }>;
  startConversation(
    input: z.infer<typeof StartConversationSchema>
  ): Promise<StartConversationResult>;
  importRemoteSnapshot(
    input: z.infer<typeof ImportRemoteSnapshotSchema>
  ): Promise<RemoteImportResult>;
  removeRemoteHost(
    input: z.infer<typeof RemoveRemoteHostSchema>
  ): Promise<{ removedHostId: string; dashboard: DashboardData }>;
  saveRemoteHostConfig(
    input: z.infer<typeof SaveRemoteHostConfigSchema>
  ): Promise<{ saved: SavedRemoteHostConfig; dashboard: DashboardData }>;
  deleteRemoteHostConfig(
    input: z.infer<typeof DeleteRemoteHostConfigSchema>
  ): Promise<{ removedHostId: string; dashboard: DashboardData }>;
  openRemotesDir(): Promise<{ ok: boolean; path: string; error?: string }>;
}

const BASE64_BODY_RE = /^[A-Za-z0-9+/]*={0,2}$/;

function decodeStrictBase64(raw: string): Buffer {
  const cleaned = raw.replace(/\s+/g, "");
  if (!cleaned || cleaned.length % 4 !== 0 || !BASE64_BODY_RE.test(cleaned)) {
    throw new AppServiceError("Invalid base64 snapshot payload.", 400);
  }
  return Buffer.from(cleaned, "base64");
}

export function createTrackerAppService(
  ctx: TrackerServerContext
): TrackerAppService {
  const isStartConversationAvailable = (): boolean =>
    Boolean(ctx.createConversation) || canUseConversationService();

  let lastRemoteSyncStatusMtimeMs = getRemoteSyncStatusMtimeMs(ctx.dataDir);

  const attachCapabilities = (dashboard: DashboardData): DashboardData => {
    const syncStatuses = loadRemoteSyncStatuses(ctx.dataDir);
    const remoteHosts = (dashboard.remoteHosts ?? []).map((rh) => {
      const st = syncStatuses[rh.hostId];
      if (rh.lastError) {
        return {
          ...rh,
          syncStatus: "error" as const,
          lastCheckedAtMs: st?.checkedAtMs ?? rh.lastSyncedAtMs
        };
      }
      if (st && (st.status === "unreachable" || st.status === "error")) {
        return {
          ...rh,
          syncStatus: st.status,
          lastError: st.message ?? rh.lastError,
          lastCheckedAtMs: st.checkedAtMs
        };
      }
      if (st && st.status === "ok") {
        return {
          ...rh,
          syncStatus: "ok" as const,
          lastCheckedAtMs: st.checkedAtMs
        };
      }
      return {
        ...rh,
        syncStatus: null,
        lastCheckedAtMs: null
      };
    });
    const availableHosts = (dashboard.availableHosts ?? []).map((ah) => {
      if (!isRemoteHost(ah.hostId)) return ah;
      const st = syncStatuses[ah.hostId];
      if (ah.lastError) {
        return {
          ...ah,
          syncStatus: "error" as const,
          lastCheckedAtMs: st?.checkedAtMs ?? ah.lastSyncedAtMs ?? null
        };
      }
      if (st && (st.status === "unreachable" || st.status === "error")) {
        return {
          ...ah,
          syncStatus: st.status,
          lastError: st.message ?? ah.lastError ?? null,
          lastCheckedAtMs: st.checkedAtMs
        };
      }
      if (st && st.status === "ok") {
        return {
          ...ah,
          syncStatus: "ok" as const,
          lastCheckedAtMs: st.checkedAtMs
        };
      }
      return {
        ...ah,
        syncStatus: null,
        lastCheckedAtMs: null
      };
    });
    return {
      ...dashboard,
      remoteHosts,
      availableHosts,
      canStartConversation: isStartConversationAvailable(),
      remotesDir: getRemotesDir(ctx.dataDir),
      savedRemoteHosts: loadSavedRemoteHostConfigs(ctx.dataDir),
      remoteSyncStatuses: syncStatuses,
      syncScriptPath: resolveSyncScriptPath(ctx.pluginRoot),
      autoUpdateCheckEnabled: ctx.db.getAutoUpdateCheckEnabled()
    };
  };

  const scanNow = async (): Promise<ScanStats> =>
    runScan({
      db: ctx.db,
      dataDir: ctx.dataDir,
      brainRoots: ctx.brainRoots,
      eventsPath: ctx.eventsPath,
      fetchSidebarTitles: ctx.fetchSidebarTitles
    });

  return {
    scanNow,

    async getDashboardData(input = {}) {
      if (!input.skipScan) {
        await scanNow();
      }
      return attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      );
    },

    async getProjectDetail(input) {
      let detail = buildProjectDetail(ctx.db, input.projectPath, {
        preset: input.timeRange,
        sinceMs: input.sinceMs,
        hostId: input.hostId
      });
      if (!detail) {
        await scanNow();
        detail = buildProjectDetail(ctx.db, input.projectPath, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        });
      }
      if (!detail) {
        throw new AppServiceError(`Project not found: ${input.projectPath}`, 404);
      }
      return detail;
    },

    async getChatDetail(input) {
      let detail = buildConversationDetail(ctx.db, input.conversationId);
      if (!detail) {
        await scanNow();
        detail = buildConversationDetail(ctx.db, input.conversationId);
      }
      if (!detail) {
        throw new AppServiceError(
          `Conversation not found: ${input.conversationId}`,
          404
        );
      }
      return detail;
    },

    async rescanAll(input = {}) {
      const stats = await scanNow();
      const scannedAtMs = Date.now();
      const currentStatusMtimeMs = getRemoteSyncStatusMtimeMs(ctx.dataDir);
      const statusChanged = currentStatusMtimeMs !== lastRemoteSyncStatusMtimeMs;
      lastRemoteSyncStatusMtimeMs = currentStatusMtimeMs;
      const changed =
        stats.transcriptsIndexed > 0 ||
        stats.hookEventsIngested > 0 ||
        (stats.titlesUpdated ?? 0) > 0 ||
        (stats.projectsUpdated ?? 0) > 0 ||
        (stats.runStatusUpdated ?? 0) > 0 ||
        (stats.lifecycleStatusUpdated ?? 0) > 0 ||
        (stats.remoteSnapshotsImported ?? 0) > 0 ||
        (stats.remoteHostsRemoved ?? 0) > 0 ||
        statusChanged;
      if (input.onlyIfChanged && !changed) {
        return {
          stats,
          changed: false,
          scannedAtMs
        };
      }
      const dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      );
      return {
        stats,
        changed,
        scannedAtMs,
        dashboard
      };
    },

    async updatePricing(input) {
      if (input.billingPlan) {
        ctx.db.saveBillingPlan(input.billingPlan);
      }
      ctx.db.savePricingRules(input.rules as ModelPricingRule[]);
      const dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      );
      return { dashboard };
    },

    async assignProject(input) {
      ctx.db.setProjectOverride(
        input.conversationId,
        input.projectPath.trim() || "Unassigned"
      );
      const dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      );
      const chatDetail = buildConversationDetail(ctx.db, input.conversationId);
      return {
        dashboard,
        chatDetail
      };
    },

    async checkUpdate(input?: z.infer<typeof CheckUpdateSchema>) {
      return checkForUpdate({
        pluginRoot: ctx.pluginRoot,
        force: Boolean(input?.force),
        store: createDbUpdateCheckStore(ctx.db)
      });
    },

    async dismissUpdate(input: z.infer<typeof DismissUpdateSchema>) {
      ctx.db.saveDismissedUpdateVersion(input.version);
      return { ok: true, dismissedVersion: input.version };
    },

    async setUpdatePreferences(input: z.infer<typeof UpdatePreferencesSchema>) {
      ctx.db.saveAutoUpdateCheckEnabled(input.autoUpdateCheckEnabled);
      return { ok: true, autoUpdateCheckEnabled: input.autoUpdateCheckEnabled };
    },

    async startConversation(input) {
      if (!isStartConversationAvailable()) {
        throw new AppServiceError(
          "Starting a new conversation is unavailable outside Antigravity.",
          503
        );
      }

      let lookupConvId = input.sourceConversationId?.trim() || "";
      let isLookupRemote = false;
      if (lookupConvId) {
        const rec = ctx.db.getConversationRecord(lookupConvId);
        if (rec && isRemoteHost(rec.hostId)) {
          isLookupRemote = true;
        }
      } else if (
        input.projectPath &&
        !isVirtualProjectPath(input.projectPath)
      ) {
        const targetPath = input.projectPath.trim();
        const candidates = ctx.db
          .getAllConversationRecords()
          .filter(
            (r) =>
              r.projectPath === targetPath &&
              (!r.hostId || r.hostId === LOCAL_HOST_ID)
          )
          .sort((a, b) => {
            const aRoot = a.parentConversationId ? 0 : 1;
            const bRoot = b.parentConversationId ? 0 : 1;
            if (aRoot !== bRoot) return bRoot - aRoot;
            return b.endedAtMs - a.endedAtMs;
          });
        lookupConvId = candidates[0]?.conversationId ?? "";
      }

      let projectMeta: ConversationProjectMeta | null = null;
      if (lookupConvId && !isLookupRemote) {
        try {
          const fetchMeta =
            ctx.fetchConversationMeta ?? fetchConversationProjectMeta;
          projectMeta = await fetchMeta(lookupConvId);
        } catch {
          projectMeta = null;
        }
      }

      try {
        const createFn =
          ctx.createConversation ?? createAntigravityConversation;
        const created = await createFn({
          prompt: input.prompt,
          title: input.title,
          projectId: projectMeta?.projectId,
          environmentId: projectMeta?.environmentId,
          tags: ["flight-recorder"]
        });
        return {
          ok: true,
          conversationId: created.conversationId,
          title: created.title
        };
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          502
        );
      }
    },

    async importRemoteSnapshot(input) {
      const safeHostId = normalizeHostId(input.hostId);
      if (!safeHostId) {
        throw new AppServiceError(
          `Invalid host ID "${input.hostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").`,
          400
        );
      }

      const bytes = decodeStrictBase64(input.sqliteBase64);
      if (bytes.length > MAX_UPLOAD_DECODED_BYTES) {
        throw new AppServiceError(
          `Snapshot exceeds the ${Math.round(MAX_UPLOAD_DECODED_BYTES / (1024 * 1024))} MiB upload limit. Use scripts/sync-remote.mjs or scp instead.`,
          400
        );
      }
      if (!isValidSqliteHeader(bytes)) {
        throw new AppServiceError(
          "File is not a valid SQLite database (missing SQLite format 3 header).",
          400
        );
      }

      try {
        writeRemoteSnapshotFile(ctx.dataDir, safeHostId, bytes);
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          400
        );
      }

      const displayNameOverrides = new Map<string, string>();
      displayNameOverrides.set(
        safeHostId,
        formatHostLabel(safeHostId, input.displayName)
      );

      const scanStats = ingestRemoteSnapshots(ctx.db, ctx.dataDir, {
        forceHostId: safeHostId,
        displayNameOverrides
      });
      const hostInfo = ctx.db
        .getRemoteHosts()
        .find((h) => h.hostId === safeHostId);
      if (!hostInfo || hostInfo.lastError) {
        const msg =
          hostInfo?.lastError ?? "Failed to import remote snapshot.";
        removeRemoteSnapshotFile(ctx.dataDir, safeHostId);
        try {
          ctx.db.deleteRemoteHost(safeHostId);
        } catch {
          // Ignore cleanup errors
        }
        throw new AppServiceError(msg, 400);
      }

      const dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostFilter
        })
      );
      return {
        host: hostInfo,
        importedCount: scanStats.conversationsImported,
        dashboard
      };
    },

    async removeRemoteHost(input) {
      const safeHostId = normalizeHostId(input.hostId);
      if (!safeHostId) {
        throw new AppServiceError(
          `Invalid remote host ID "${input.hostId}".`,
          400
        );
      }

      removeRemoteSnapshotFile(ctx.dataDir, safeHostId);
      ctx.db.deleteRemoteHost(safeHostId);
      if (
        !loadSavedRemoteHostConfigs(ctx.dataDir).some(
          (h) => h.hostId === safeHostId
        )
      ) {
        deleteRemoteSyncStatus(ctx.dataDir, safeHostId);
      }

      const nextHostFilter =
        input.hostFilter === safeHostId ? ALL_HOSTS_FILTER : input.hostFilter;
      const dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: nextHostFilter
        })
      );
      return {
        removedHostId: safeHostId,
        dashboard
      };
    },

    async saveRemoteHostConfig(input) {
      let saved: SavedRemoteHostConfig;
      try {
        saved = saveRemoteHostConfig(ctx.dataDir, {
          sshTarget: input.sshTarget,
          hostId: input.hostId,
          mode: input.mode ?? "raw"
        }).saved;
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          400
        );
      }

      const dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostFilter
        })
      );
      return { saved, dashboard };
    },

    async deleteRemoteHostConfig(input) {
      const safeHostId = normalizeHostId(input.hostId);
      if (!safeHostId) {
        throw new AppServiceError(
          `Invalid remote host ID "${input.hostId}".`,
          400
        );
      }
      try {
        deleteRemoteHostConfig(ctx.dataDir, safeHostId);
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          400
        );
      }
      deleteRemoteSyncStatus(ctx.dataDir, safeHostId);

      const dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostFilter
        })
      );
      return {
        removedHostId: safeHostId,
        dashboard
      };
    },

    async openRemotesDir() {
      const remotesDir = getRemotesDir(ctx.dataDir);
      try {
        fs.mkdirSync(remotesDir, { recursive: true, mode: 0o700 });
      } catch (err) {
        return {
          ok: false,
          path: remotesDir,
          error: err instanceof Error ? err.message : String(err)
        };
      }
      const res = await (ctx.openDirectory
        ? ctx.openDirectory(remotesDir)
        : openDirectoryInOs(remotesDir));
      return {
        ok: res.ok,
        path: remotesDir,
        ...(res.error ? { error: res.error } : {})
      };
    }
  };
}
