import type { ErrorTriage } from "./errorTriage.js";


export type SurfaceType = "antigravity" | "cli" | "ide" | "unknown";

export type SwarmRole = "coordinator" | "worker";

export type ConversationTitleSource = "sidebar" | "prompt";

export interface ChildConversationLink {
  conversationId: string;
  role: string | null;
  typeName: string | null;
}

export type TelemetrySource = "transcript" | "db_only";

export type RunStatus = "running" | "killed" | "idle";

export type ChatLifecycleStatus = "active" | "archived" | "deleted";

export type ProjectSource =
  | "manual"
  | "hook"
  | "summary_db"
  | "parent"
  | "sidebar"
  | "standalone"
  | "inferred"
  | "unassigned";

export type ToolCategory =
  | "skill"
  | "mcp"
  | "subagent"
  | "command"
  | "file_read"
  | "file_write"
  | "search"
  | "browser"
  | "other";

export type FileTouchAction = "read" | "edit" | "create";

export type DiagnosticSeverity = "info" | "warning" | "critical";

export type DiagnosticCategory =
  | "token_driver"
  | "cache_miss"
  | "slow_step"
  | "repeated_read"
  | "error_retry"
  | "model_split"
  | "unused_skill"
  | "high_skill_overhead"
  | "tool_thrash"
  | "subagent_candidate"
  | "compaction_cliff";

export interface ModelPricingRule {
  id: string;
  pattern: string;
  label: string;
  inputPer1M: number;
  cacheReadPer1M: number;
  outputPer1M: number;
  enabled: boolean;
  retired?: boolean;
}

export interface ModelAvailabilitySignal {
  model: string;
  lastSeenAtMs: number;
  lastUnavailableErrorAtMs: number | null;
  lastUnavailableReason: string | null;
}

export interface ModelAvailabilityStatus {
  status: "active" | "retired" | "unavailable" | "inactive";
  badge: string | null;
  reason: string | null;
}

export interface ModelUsageMetric {
  model: string;
  steps: number;
  stepShare: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  totalTokens: number;
  tokenShare: number;
  cacheHitRatio: number;
  modelDurationMs: number;
  timeShare: number;
  estimatedCostUsd: number | null;
  chatCount: number;
  thinkingTokens?: number;
  responseTokens?: number;
  hasThinkingTelemetry?: boolean;
  thinkingShare?: number | null;
}

export interface ModelSwitchEvent {
  stepIndex: number;
  turnIndex: number;
  fromModel: string;
  toModel: string;
  createdAtMs: number;
  isCacheMiss: boolean;
  inputTokensAfter: number;
  trigger: string;
}

export interface TokenSummary {
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  peakContextTokens: number;
  cacheHitRatio: number;
  hasTokenTelemetry: boolean;
  estimatedCostUsd: number | null;
  cacheSavingsUsd: number | null;
  unpricedModels: string[];
  contextLimitTokens?: number | null;
  peakFillRatio?: number;
  thinkingTokens?: number;
  responseTokens?: number;
  hasThinkingTelemetry?: boolean;
}

export interface TimeSummary {
  activeMs: number;
  modelMs: number;
  toolWallMs: number;
  toolSumMs: number;
  parallelismFactor: number;
  subagentMs: number;
  userIdleMs: number;
  wallClockMs: number;
}

export interface ToolCallRecord {
  id: number;
  stepIndex: number;
  plannerStepIndex: number;
  turnIndex: number;
  toolCallId: string | null;
  toolName: string;
  category: ToolCategory;
  mcpServer: string | null;
  skillName: string | null;
  skillPlugin: string | null;
  targetPath: string | null;
  childConversationId: string | null;
  childConversationIds?: string[];
  childLinks?: ChildConversationLink[];
  startedAtMs: number | null;
  completedAtMs: number | null;
  durationMs: number;
  argsPreview: string;
  resultBytes: number;
  estResultTokens: number;
  attributedInputTokens: number;
  compoundedCacheTokens: number;
  isError: boolean;
  errorPreview: string | null;
  /** Shell exit code for run_command results, when present. */
  exitCode?: number | null;
  /** Verdict, headline, explanation and search query for failed / non-zero-exit results. */
  errorTriage?: ErrorTriage | null;
  /** First sentences of the agent's next message after this result (triaged results only). */
  agentTake?: string | null;
}

export interface PlannerStepRecord {
  stepIndex: number;
  turnIndex: number;
  model: string;
  createdAtMs: number;
  completedAtMs: number | null;
  modelDurationMs: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  totalContextTokens: number;
  cacheHitRatio: number;
  isCacheMiss: boolean;
  cacheMissCause: string | null;
  thinkingChars: number;
  contentChars: number;
  toolCallCount: number;
  status: string;
  estimatedCostUsd: number | null;
  attributedSummary: string;
  liveContextTokens?: number | null;
  contextLimitTokens?: number | null;
  thinkingTokens?: number | null;
  responseTokens?: number | null;
  isCompaction?: boolean;
  compactedTokens?: number;
}

export interface TurnRecord {
  turnIndex: number;
  promptPreview: string;
  slashCommand: string | null;
  startedAtMs: number;
  endedAtMs: number;
  activeMs: number;
  modelMs: number;
  toolWallMs: number;
  userIdleBeforeMs: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  cacheHitRatio: number;
}

export type PluginSkillChildKind = "SubSkill" | "MCP" | "CLI" | "Reference";

export interface ToolErrorSample {
  message: string;
  toolName: string;
  target: string | null;
  count: number;
  /** Short triaged headline for the error, when available. */
  headline?: string;
  /** Clean web-search query, only when the error has a searchable signature. */
  searchQuery?: string;
  conversationId?: string;
  conversationTitle?: string;
  stepIndex?: number;
  childName?: string;
  childKind?: PluginSkillChildKind;
}

export interface SkillToolMetric {
  key: string;
  name: string;
  category: "Skill" | "Tool" | "MCP" | "Subagent";
  pluginOrServer: string | null;
  calls: number;
  errors: number;
  errorSamples?: ToolErrorSample[];
  totalDurationMs: number;
  resultBytes: number;
  directTokens: number;
  compoundedCacheTokens: number;
  estimatedCostUsd: number | null;
}

export interface PluginSkillChildMetric {
  key: string;
  name: string;
  kind: PluginSkillChildKind;
  calls: number;
  errors: number;
  errorSamples?: ToolErrorSample[];
  drivenActiveMs: number;
  drivenCostUsd: number | null;
  instructionTokens: number;
  executionTokens: number;
  totalTokens: number;
  duplicateReads: number;
  isUnusedLoad: boolean;
  targetPaths: string[];
}

export type PluginSkillOrigin = "builtin" | "external";

export type PluginSkillScope = "builtin" | "global" | "project" | "mixed";

export interface PluginSkillMetric {
  id: string;
  name: string;
  kind: "Plugin" | "Skill";
  origin?: PluginSkillOrigin;
  scope?: PluginSkillScope;
  calls: number;
  errors: number;
  errorSamples?: ToolErrorSample[];
  totalDurationMs: number;
  drivenActiveMs: number;
  timeShare: number;
  drivenCostUsd: number | null;
  costShare: number | null;
  instructionTokens: number;
  executionTokens: number;
  directTokens: number;
  compoundedCacheTokens: number;
  totalTokens: number;
  tokenShare: number;
  estimatedCostUsd: number | null;
  warningCount: number;
  warnings: string[];
  prescription: string | null;
  targetPaths: string[];
  children: PluginSkillChildMetric[];
  chatCount: number;
  projectCount?: number;
}

export interface FileTouchRecord {
  path: string;
  reads: number;
  edits: number;
  creates: number;
  totalBytesRead: number;
  directTokens: number;
  compoundedCacheTokens: number;
  lastTouchedAtMs: number;
}

export interface DiagnosticFinding {
  id: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  title: string;
  detail: string;
  stepIndex: number | null;
  turnIndex: number | null;
  impactTokens: number | null;
  impactMs: number | null;
  citation: string;
}

export interface ConversationSummary {
  conversationId: string;
  hostId?: string;
  title: string;
  titleSource?: ConversationTitleSource;
  firstPromptPreview?: string | null;
  surface: SurfaceType;
  projectPath: string;
  projectName: string;
  projectSource: ProjectSource;
  parentConversationId: string | null;
  subagentRole: string | null;
  subagentType: string | null;
  swarmRole?: SwarmRole | null;
  swarmTitle?: string | null;
  startedAtMs: number;
  endedAtMs: number;
  terminationReason: string | null;
  models: string[];
  modelBreakdown: ModelUsageMetric[];
  slashCommands: string[];
  turnCount: number;
  stepCount: number;
  toolCallCount: number;
  errorCount: number;
  skillsUsed: string[];
  topPluginsSkills: string[];
  tokens: TokenSummary;
  time: TimeSummary;
  hasLiveHooks: boolean;
  telemetrySource?: TelemetrySource;
  runStatus?: RunStatus;
  lifecycleStatus?: ChatLifecycleStatus;
  compactionCount?: number;
}

export interface ConversationDetail {
  summary: ConversationSummary;
  turns: TurnRecord[];
  plannerSteps: PlannerStepRecord[];
  modelSwitches: ModelSwitchEvent[];
  combinedModelBreakdown?: ModelUsageMetric[];
  subagentModelBreakdown?: ModelUsageMetric[];
  toolCalls: ToolCallRecord[];
  skillToolMetrics: SkillToolMetric[];
  pluginSkillMetrics: PluginSkillMetric[];
  filesTouched: FileTouchRecord[];
  diagnostics: DiagnosticFinding[];
  subagents: ConversationSummary[];
  scopeActiveMs?: number;
  swarmTasks?: Record<string, string>;
  combinedTokens?: TokenSummary;
}

export interface ContextHealthSummary {
  measuredChatCount: number;
  avgPeakContextTokens: number;
  maxPeakContextTokens: number;
  avgPeakFillRatio: number;
  under80PctCount: number;
  under80PctRatio: number;
  warning80PctChats: number;
  critical95PctChats: number;
  compactionEventCount: number;
}

export interface PeriodComparison {
  label: string;
  priorSinceMs: number;
  priorUntilMs: number;
  hasPriorActivity: boolean;
  priorChatCount: number;
  priorSubagentCount: number;
  priorTotalTokens: number;
  priorFreshOutputTokens?: number;
  priorCacheHitRatio: number;
  priorActiveMs: number;
  priorEstimatedCostUsd: number | null;
  priorAvgPeakContextTokens: number;
  priorMeasuredChatCount: number;
  chatsDeltaPct: number | null;
  tokensDeltaPct: number | null;
  freshOutputDeltaPct?: number | null;
  cacheHitDeltaPp: number | null;
  activeMsDeltaPct: number | null;
  costDeltaPct: number | null;
  avgPeakContextDeltaPct: number | null;
}

export interface ProjectSummary {
  projectPath: string;
  hostId?: string;
  projectName: string;
  chatCount: number;
  subagentCount: number;
  swarmCount?: number;
  firstActivityMs: number;
  lastActivityMs: number;
  models: string[];
  modelBreakdown: ModelUsageMetric[];
  topSkills: string[];
  topPluginsSkills: string[];
  topTools: string[];
  mcpServers: string[];
  slashCommands: string[];
  tokens: TokenSummary;
  time: TimeSummary;
  contextHealth: ContextHealthSummary;
  errorCount: number;
  lifecycleStatus?: ChatLifecycleStatus;
  isPathMissing?: boolean;
}

export type BillingPlanId = "payg" | "google_ai" | "enterprise";

export type TimeRangePreset = "5h" | "today" | "7d" | "30d" | "all";

export interface TimeRangeWindow {
  preset: TimeRangePreset;
  sinceMs: number | null;
  untilMs: number;
  firstActivityMs: number;
  lastActivityMs: number;
}

export interface ProjectDetail {
  summary: ProjectSummary;
  chats: ConversationSummary[];
  skillToolMetrics: SkillToolMetric[];
  pluginSkillMetrics: PluginSkillMetric[];
  filesTouched: FileTouchRecord[];
  diagnostics: DiagnosticFinding[];
  timeRange: TimeRangeWindow;
  periodComparison: PeriodComparison | null;
}

export type ActivityGranularity = "30m" | "hour" | "day" | "week" | "month";

export interface ActivityBucketHostBreakdown {
  hostId: string;
  totalTokens: number;
  freshOutputTokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  chatCount: number;
}

export interface ActivityHostSummary {
  hostId: string;
  label: string;
  totalTokens: number;
  freshOutputTokens: number;
  chatCount: number;
}

export interface ActivityBucket {
  startMs: number;
  endMs: number;
  label: string;
  axisLabel: string;
  totalTokens: number;
  freshOutputTokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  chatCount: number;
  byHost?: Record<string, ActivityBucketHostBreakdown>;
}

export interface ActivitySeries {
  granularity: ActivityGranularity;
  peakBucketLabel: string;
  peakBucketTokens: number;
  peakBucketDate: string | null;
  longestChatActiveMs: number;
  longestChatTitle: string | null;
  longestChatId: string | null;
  activeDays: number;
  buckets: ActivityBucket[];
  hosts?: ActivityHostSummary[];
}

export type RemoteSyncMode = "auto" | "raw" | "sqlite";
export type RemoteSyncTransport = "auto" | "rsync" | "tar";
export type RemoteSyncStatusKind = "ok" | "unreachable" | "error";

export interface RemoteSyncStatusRecord {
  status: RemoteSyncStatusKind;
  code: string | null;
  message: string | null;
  checkedAtMs: number;
  lastSuccessAtMs: number | null;
}

export interface SavedRemoteHostConfig {
  hostId: string;
  sshTarget: string;
  mode: RemoteSyncMode;
  transport: RemoteSyncTransport;
  remotePath?: string | null;
  remoteHome?: string | null;
}

export interface RemoteHostInfo {
  hostId: string;
  displayName: string;
  lastSyncedAtMs: number;
  fileSize: number;
  conversationCount: number;
  lastError: string | null;
  syncStatus?: RemoteSyncStatusKind | null;
  lastCheckedAtMs?: number | null;
}

export interface HostFilterOption {
  hostId: string;
  label: string;
  chatCount: number;
  lastSyncedAtMs?: number | null;
  lastError?: string | null;
  syncStatus?: RemoteSyncStatusKind | null;
  lastCheckedAtMs?: number | null;
}

export interface RemoteImportResult {
  host: RemoteHostInfo;
  importedCount: number;
  dashboard: DashboardData;
}

export interface DashboardData {
  generatedAtMs: number;
  timeRange: TimeRangeWindow;
  periodComparison: PeriodComparison | null;
  activitySeries?: ActivitySeries;
  totals: {
    projectCount: number;
    chatCount: number;
    subagentCount: number;
    swarmCount?: number;
    tokens: TokenSummary;
    time: TimeSummary;
    contextHealth: ContextHealthSummary;
    errorCount: number;
    modelBreakdown: ModelUsageMetric[];
  };
  projects: ProjectSummary[];
  pluginSkillMetrics: PluginSkillMetric[];
  recentChats: ConversationSummary[];
  pricingRules: ModelPricingRule[];
  billingPlan?: BillingPlanId;
  unpricedModels: string[];
  modelSignals?: Record<string, ModelAvailabilitySignal>;
  latestGlobalActivityMs?: number;
  canStartConversation?: boolean;
  hostFilter?: string;
  remoteHosts?: RemoteHostInfo[];
  availableHosts?: HostFilterOption[];
  remotesDir?: string;
  savedRemoteHosts?: SavedRemoteHostConfig[];
  remoteSyncStatuses?: Record<string, RemoteSyncStatusRecord>;
  syncScriptPath?: string;
  autoUpdateCheckEnabled?: boolean;
}

export interface StartConversationResult {
  ok: boolean;
  conversationId: string;
  title: string | null;
}

export interface TroubleshootPromptOptions {
  title?: string;
  sourceConversationId?: string;
  projectPath?: string;
}

export type PluginInstallMethod = "git" | "marketplace" | "zip";

export interface CachedUpdateCheckData {
  checkedAtMs: number;
  latestVersion: string;
  releaseUrl?: string;
  source?: "github_release" | "manifest";
}

export interface UpdateCheckResult {
  status: "up_to_date" | "update_available" | "error" | "disabled";
  currentVersion: string;
  latestVersion: string | null;
  installMethod: PluginInstallMethod;
  pluginRoot: string | null;
  updateCommand: string | null;
  repoUrl: string;
  releaseUrl?: string;
  source?: "github_release" | "manifest";
  checkedAtMs: number;
  message?: string;
  cached?: boolean;
  dismissedVersion?: string | null;
}
