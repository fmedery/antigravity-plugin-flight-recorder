import type {
  BillingPlanId,
  ModelAvailabilitySignal,
  ModelAvailabilityStatus,
  ModelPricingRule,
  TimeRangePreset
} from "./types.js";

export interface BillingPlanOption {
  id: BillingPlanId;
  label: string;
  shortLabel: string;
  pillLabel: string;
  monthlyUsd: number | null;
  kind: "payg" | "subscription";
  description: string;
}

export const BILLING_PLANS: readonly BillingPlanOption[] = [
  {
    id: "payg",
    label: "Pay-as-you-go / AI Credits",
    shortLabel: "PAYG / Credits",
    pillLabel: "Pay-as-you-go",
    monthlyUsd: null,
    kind: "payg",
    description:
      "Tracks direct per-token API or AI-credit spend using the USD table below."
  },
  {
    id: "free",
    label: "Individual Free ($0/mo)",
    shortLabel: "Free",
    pillLabel: "Free ($0)",
    monthlyUsd: 0,
    kind: "subscription",
    description:
      "Weekly quota — hides USD and shows exact token shares & fresh+output workload from transcripts."
  },
  {
    id: "pro",
    label: "Google AI Pro ($19.99/mo)",
    shortLabel: "AI Pro",
    pillLabel: "AI Pro ($19.99)",
    monthlyUsd: 19.99,
    kind: "subscription",
    description:
      "5-hour & weekly quota — hides USD and shows exact token shares & fresh+output workload from transcripts."
  },
  {
    id: "ultra_5x",
    label: "Google AI Ultra 5x ($99.99/mo)",
    shortLabel: "Ultra 5x",
    pillLabel: "Ultra 5x ($99.99)",
    monthlyUsd: 99.99,
    kind: "subscription",
    description:
      "5x quota pool — hides USD and shows exact token shares & fresh+output workload from transcripts."
  },
  {
    id: "ultra_20x",
    label: "Google AI Ultra 20x ($199.99/mo)",
    shortLabel: "Ultra 20x",
    pillLabel: "Ultra 20x ($199.99)",
    monthlyUsd: 199.99,
    kind: "subscription",
    description:
      "20x quota pool — hides USD and shows exact token shares & fresh+output workload from transcripts."
  }
];

export function isValidBillingPlanId(raw: unknown): raw is BillingPlanId {
  return (
    raw === "payg" ||
    raw === "free" ||
    raw === "pro" ||
    raw === "ultra_5x" ||
    raw === "ultra_20x"
  );
}

export function getBillingPlanOption(planId?: BillingPlanId): BillingPlanOption {
  return BILLING_PLANS.find((p) => p.id === planId) ?? BILLING_PLANS[0];
}

export function isQuotaBillingPlan(planId?: BillingPlanId): boolean {
  return getBillingPlanOption(planId).kind === "subscription";
}

export function formatTokenSharePct(
  partTokens: number,
  totalTokens: number
): string {
  if (
    !Number.isFinite(partTokens) ||
    !Number.isFinite(totalTokens) ||
    totalTokens <= 0 ||
    partTokens <= 0
  ) {
    return "0%";
  }
  const pct = (partTokens / totalTokens) * 100;
  if (pct < 0.1) return "<0.1%";
  if (pct >= 99.95) return "100%";
  return `${pct.toFixed(1)}%`;
}

export function getCostKpiLabel(planId?: BillingPlanId): string {
  return isQuotaBillingPlan(planId) ? "Fresh + Output" : "Est. Cost";
}

export function formatPlanValueNote(
  estimatedCostUsd: number | null,
  planId: BillingPlanId | undefined,
  preset: TimeRangePreset
): string | null {
  const plan = getBillingPlanOption(planId);
  if (plan.kind === "payg" || estimatedCostUsd === null) {
    return null;
  }
  if (plan.monthlyUsd === null || plan.monthlyUsd === 0) {
    return preset === "5h" ? "5h quota window (Free)" : "Quota weight (Free plan)";
  }
  if (preset === "30d") {
    const ratio = estimatedCostUsd / plan.monthlyUsd;
    const ratioStr = ratio < 0.05 ? "<0.1×" : `~${ratio.toFixed(1)}×`;
    return `${ratioStr} ${plan.shortLabel} ($${plan.monthlyUsd}/mo)`;
  }
  if (preset === "5h") {
    return `5h quota window (${plan.shortLabel})`;
  }
  return `API-equiv (${plan.shortLabel} $${plan.monthlyUsd}/mo)`;
}

export const MODEL_INACTIVE_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000;
export const PRICING_CATALOG_VERIFIED_DATE = "2026-11-28";

export const GEMINI_PRICING_DOCS_URL =
  "https://ai.google.dev/gemini-api/docs/pricing";
export const ANTHROPIC_PRICING_DOCS_URL =
  "https://platform.claude.com/docs/en/about-claude/pricing";

export const DEFAULT_RETIRED_MODEL_PATTERNS: readonly string[] = [
  "gemini-1.*",
  "gemini-2.0-*",
  "gemini-2.5-*",
  "gemini-3.*",
  "gemini-3-*",
  "gemini-4-argon*",
  "claude-3*",
  "claude-sonnet-4*",
  "claude-opus-4*",
  "claude-haiku-4*"
];

export function isUnpriceablePlaceholderModel(model: string): boolean {
  const normalized = (model || "").trim().toLowerCase();
  return !normalized || normalized === "auto" || normalized === "unknown";
}

export interface DefaultPricingSourceInfo {
  shortLabel: string;
  provider: string;
  tier: string;
  verifiedDate: string;
  detail: string;
  url: string;
}

function makeGeminiSource(
  tier: string,
  anchor?: string,
  extraNote?: string
): DefaultPricingSourceInfo {
  const url = anchor
    ? `${GEMINI_PRICING_DOCS_URL}#${anchor}`
    : GEMINI_PRICING_DOCS_URL;
  const suffix = extraNote ? ` ${extraNote}` : "";
  return {
    shortLabel: "Gemini API",
    provider: "Google Gemini API",
    tier,
    verifiedDate: PRICING_CATALOG_VERIFIED_DATE,
    detail: `Built-in static reference rate from official Google Gemini API (${tier}, verified ${PRICING_CATALOG_VERIFIED_DATE}).${suffix} Not live-fetched and not Antigravity plan or credit billing.`,
    url
  };
}

function makeAnthropicSource(
  tier: string,
  extraNote?: string
): DefaultPricingSourceInfo {
  const suffix = extraNote ? ` ${extraNote}` : "";
  return {
    shortLabel: "Anthropic API",
    provider: "Anthropic Claude API",
    tier,
    verifiedDate: PRICING_CATALOG_VERIFIED_DATE,
    detail: `Built-in static reference rate from official Anthropic Claude API (${tier}, verified ${PRICING_CATALOG_VERIFIED_DATE}).${suffix} Not live-fetched and not Antigravity plan or credit billing.`,
    url: ANTHROPIC_PRICING_DOCS_URL
  };
}

export const DEFAULT_PRICING_SOURCE_INFO: Readonly<
  Record<string, DefaultPricingSourceInfo>
> = {
  // Active Google Gemini 4 models
  "gemini-4-carbon": makeGeminiSource(
    "Paid Intro (thru Nov 30, 2026)",
    "gemini-4-carbon",
    "Standard paid rate becomes $4.00 / $0.20 / $20.00 starting Dec 1, 2026."
  ),
  "gemini-4-neon": makeGeminiSource(
    "Standard Paid (1M flat)",
    "gemini-4-neon"
  ),
  "gemini-4-hydrogen": makeGeminiSource(
    "Standard Paid (1M flat)",
    "gemini-4-hydrogen"
  ),
  // Active Anthropic Claude 5 / 5.5 models
  "claude-opus-5-5": makeAnthropicSource("Standard"),
  "claude-sonnet-5-5": makeAnthropicSource("Standard"),
  "claude-haiku-5-5": makeAnthropicSource(
    "Standard (≤100k)",
    "Prompts >100k tokens: $0.50 / $0.05 / $2.50."
  ),
  "claude-opus-5": makeAnthropicSource("Standard"),
  "claude-sonnet-5": makeAnthropicSource("Standard"),
  // Retired / Legacy Google Gemini models
  "gemini-4-argon": makeGeminiSource(
    "Paid Intro (thru Nov 30, 2026)",
    "gemini-4-argon",
    "Standard paid rate becomes $4.00 / $0.20 / $20.00 starting Dec 1, 2026."
  ),
  "gemini-3.8-flash": makeGeminiSource(
    "Paid Intro (thru Dec 31, 2026)",
    "gemini-3.8-flash",
    "Standard paid rate becomes $1.50 / $0.15 / $7.50 starting Jan 1, 2027."
  ),
  "gemini-3.6-flash": makeGeminiSource(
    "Paid Intro (thru Dec 31, 2026)",
    "gemini-3.6-flash",
    "Standard paid rate becomes $1.50 / $0.15 / $7.50 starting Jan 1, 2027."
  ),
  "gemini-3.5-flash-lite": makeGeminiSource(
    "Standard Paid",
    "gemini-3.5-flash-lite"
  ),
  "gemini-3.1-pro": makeGeminiSource(
    "Standard Paid (≤200k)",
    "gemini-3.1-pro-preview",
    "Prompts >200k tokens: $4.00 / $0.40 / $18.00."
  ),
  "gemini-3.1-flash-lite": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-3.1-flash-lite"
  ),
  "gemini-3-flash": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-3-flash-preview"
  ),
  "gemini-2.5-pro": makeGeminiSource(
    "Standard Paid (≤200k)",
    "gemini-2.5-pro",
    "Prompts >200k tokens: $2.50 / $0.25 / $15.00."
  ),
  "gemini-2.5-flash": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-2.5-flash"
  ),
  "gemini-2.5-flash-lite": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-2.5-flash-lite"
  ),
  "gemini-2.0-flash": makeGeminiSource("Legacy Standard Paid"),
  // Retired / Legacy Anthropic Claude models
  "claude-opus-4-8": makeAnthropicSource("Standard"),
  "claude-opus-4-7": makeAnthropicSource("Standard"),
  "claude-opus-4-6": makeAnthropicSource("Standard"),
  "claude-opus-4-5": makeAnthropicSource("Standard"),
  "claude-haiku-4-5": makeAnthropicSource("Standard"),
  "claude-sonnet-4": makeAnthropicSource("Standard"),
  "claude-opus-4": makeAnthropicSource("Standard")
};

export interface PricingRuleSourceBadge {
  kind: "builtin" | "edited_default" | "custom";
  label: string;
  detail: string;
  url?: string;
  tier?: string;
  verifiedDate?: string;
}

export function describePricingRuleSource(
  rule: ModelPricingRule
): PricingRuleSourceBadge {
  const defaultRule = DEFAULT_PRICING_RULES.find((d) => d.id === rule.id);
  const sourceInfo = DEFAULT_PRICING_SOURCE_INFO[rule.id];
  if (defaultRule && sourceInfo) {
    const unchanged =
      rule.pattern.trim() === defaultRule.pattern &&
      rule.inputPer1M === defaultRule.inputPer1M &&
      rule.cacheReadPer1M === defaultRule.cacheReadPer1M &&
      rule.outputPer1M === defaultRule.outputPer1M;
    if (unchanged) {
      return {
        kind: "builtin",
        label: sourceInfo.shortLabel,
        detail: sourceInfo.detail,
        url: sourceInfo.url,
        tier: sourceInfo.tier,
        verifiedDate: sourceInfo.verifiedDate
      };
    }
    return {
      kind: "edited_default",
      label: "Custom (edited)",
      detail: `User-edited override of built-in ${sourceInfo.provider} reference rule (stored locally in SQLite).`
    };
  }
  return {
    kind: "custom",
    label: "Custom",
    detail: "User-defined rate (stored locally in SQLite)."
  };
}

export const DEFAULT_PRICING_RULES: ModelPricingRule[] = [
  // Active Google Gemini 4 models
  {
    id: "gemini-4-carbon",
    pattern: "gemini-4-carbon*",
    label: "Gemini 4 Carbon",
    inputPer1M: 2.0,
    cacheReadPer1M: 0.1,
    outputPer1M: 10.0,
    enabled: true
  },
  {
    id: "gemini-4-neon",
    pattern: "gemini-4-neon*",
    label: "Gemini 4 Neon",
    inputPer1M: 3.0,
    cacheReadPer1M: 0.15,
    outputPer1M: 15.0,
    enabled: true
  },
  {
    id: "gemini-4-hydrogen",
    pattern: "gemini-4-hydrogen*",
    label: "Gemini 4 Hydrogen",
    inputPer1M: 1.5,
    cacheReadPer1M: 0.075,
    outputPer1M: 7.5,
    enabled: true
  },
  // Active Anthropic Claude 5 / 5.5 models
  {
    id: "claude-opus-5-5",
    pattern: "claude-opus-5-5*",
    label: "Claude Opus 5.5",
    inputPer1M: 4.0,
    cacheReadPer1M: 0.2,
    outputPer1M: 20.0,
    enabled: true
  },
  {
    id: "claude-sonnet-5-5",
    pattern: "claude-sonnet-5-5*",
    label: "Claude Sonnet 5.5",
    inputPer1M: 2.0,
    cacheReadPer1M: 0.1,
    outputPer1M: 10.0,
    enabled: true
  },
  {
    id: "claude-haiku-5-5",
    pattern: "claude-haiku-5-5*",
    label: "Claude Haiku 5.5",
    inputPer1M: 0.1,
    cacheReadPer1M: 0.01,
    outputPer1M: 0.5,
    enabled: true
  },
  {
    id: "claude-opus-5",
    pattern: "claude-opus-5*",
    label: "Claude Opus 5",
    inputPer1M: 5.0,
    cacheReadPer1M: 0.5,
    outputPer1M: 25.0,
    enabled: true
  },
  {
    id: "claude-sonnet-5",
    pattern: "claude-sonnet-5*",
    label: "Claude Sonnet 5",
    inputPer1M: 2.0,
    cacheReadPer1M: 0.2,
    outputPer1M: 10.0,
    enabled: true
  },
  // Retired / Legacy Google Gemini models
  {
    id: "gemini-4-argon",
    pattern: "gemini-4-argon*",
    label: "Gemini 4 Argon",
    inputPer1M: 2.0,
    cacheReadPer1M: 0.1,
    outputPer1M: 10.0,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-3.8-flash",
    pattern: "gemini-3.8-flash*",
    label: "Gemini 3.8 Flash",
    inputPer1M: 0.75,
    cacheReadPer1M: 0.075,
    outputPer1M: 3.75,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-3.6-flash",
    pattern: "gemini-3.6-flash*",
    label: "Gemini 3.6 Flash",
    inputPer1M: 0.75,
    cacheReadPer1M: 0.075,
    outputPer1M: 3.75,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-3.5-flash-lite",
    pattern: "gemini-3.5-flash-lite*",
    label: "Gemini 3.5 Flash-Lite",
    inputPer1M: 0.3,
    cacheReadPer1M: 0.03,
    outputPer1M: 2.5,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-3.1-pro",
    pattern: "gemini-3.1-pro*",
    label: "Gemini 3.1 Pro",
    inputPer1M: 2.0,
    cacheReadPer1M: 0.2,
    outputPer1M: 12.0,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-3.1-flash-lite",
    pattern: "gemini-3.1-flash-lite*",
    label: "Gemini 3.1 Flash-Lite",
    inputPer1M: 0.25,
    cacheReadPer1M: 0.025,
    outputPer1M: 1.5,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-3-flash",
    pattern: "gemini-3-flash*",
    label: "Gemini 3 Flash",
    inputPer1M: 0.5,
    cacheReadPer1M: 0.05,
    outputPer1M: 3.0,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-2.5-pro",
    pattern: "gemini-2.5-pro*",
    label: "Gemini 2.5 Pro",
    inputPer1M: 1.25,
    cacheReadPer1M: 0.125,
    outputPer1M: 10.0,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-2.5-flash",
    pattern: "gemini-2.5-flash*",
    label: "Gemini 2.5 Flash",
    inputPer1M: 0.3,
    cacheReadPer1M: 0.03,
    outputPer1M: 2.5,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-2.5-flash-lite",
    pattern: "gemini-2.5-flash-lite*",
    label: "Gemini 2.5 Flash-Lite",
    inputPer1M: 0.1,
    cacheReadPer1M: 0.01,
    outputPer1M: 0.4,
    enabled: true,
    retired: true
  },
  {
    id: "gemini-2.0-flash",
    pattern: "gemini-2.0-flash*",
    label: "Gemini 2.0 Flash",
    inputPer1M: 0.1,
    cacheReadPer1M: 0.025,
    outputPer1M: 0.4,
    enabled: true,
    retired: true
  },
  // Retired / Legacy Anthropic Claude models
  {
    id: "claude-opus-4-8",
    pattern: "claude-opus-4-8*",
    label: "Claude Opus 4.8",
    inputPer1M: 5.0,
    cacheReadPer1M: 0.5,
    outputPer1M: 25.0,
    enabled: true,
    retired: true
  },
  {
    id: "claude-opus-4-7",
    pattern: "claude-opus-4-7*",
    label: "Claude Opus 4.7",
    inputPer1M: 5.0,
    cacheReadPer1M: 0.5,
    outputPer1M: 25.0,
    enabled: true,
    retired: true
  },
  {
    id: "claude-opus-4-6",
    pattern: "claude-opus-4-6*",
    label: "Claude Opus 4.6",
    inputPer1M: 5.0,
    cacheReadPer1M: 0.5,
    outputPer1M: 25.0,
    enabled: true,
    retired: true
  },
  {
    id: "claude-opus-4-5",
    pattern: "claude-opus-4-5*",
    label: "Claude Opus 4.5",
    inputPer1M: 5.0,
    cacheReadPer1M: 0.5,
    outputPer1M: 25.0,
    enabled: true,
    retired: true
  },
  {
    id: "claude-haiku-4-5",
    pattern: "claude-haiku-4-5*",
    label: "Claude Haiku 4.5",
    inputPer1M: 1.0,
    cacheReadPer1M: 0.1,
    outputPer1M: 5.0,
    enabled: true,
    retired: true
  },
  {
    id: "claude-sonnet-4",
    pattern: "claude-sonnet-4*",
    label: "Claude Sonnet 4",
    inputPer1M: 3.0,
    cacheReadPer1M: 0.3,
    outputPer1M: 15.0,
    enabled: true,
    retired: true
  },
  {
    id: "claude-opus-4",
    pattern: "claude-opus-4*",
    label: "Claude Opus 4",
    inputPer1M: 15.0,
    cacheReadPer1M: 1.5,
    outputPer1M: 75.0,
    enabled: true,
    retired: true
  }
];

export const LEGACY_DEFAULT_PRICING_UPDATES: Readonly<
  Record<
    string,
    {
      pattern: string;
      inputPer1M: number;
      cacheReadPer1M: number;
      outputPer1M: number;
    }
  >
> = {
  "gemini-2.5-pro": {
    pattern: "gemini-2.5-pro*",
    inputPer1M: 1.25,
    cacheReadPer1M: 0.3125,
    outputPer1M: 10.0
  },
  "gemini-2.5-flash": {
    pattern: "gemini-2.5-flash*",
    inputPer1M: 0.15,
    cacheReadPer1M: 0.0375,
    outputPer1M: 0.6
  }
};

function wildcardMatch(text: string, rawPattern: string): boolean {
  const pat = rawPattern
    .trim()
    .toLowerCase()
    .slice(0, 128)
    .replace(/\*+/g, "*");
  const str = text.slice(0, 256);

  let tIdx = 0;
  let pIdx = 0;
  let starIdx = -1;
  let matchIdx = 0;

  while (tIdx < str.length) {
    if (pIdx < pat.length && (pat[pIdx] === "?" || pat[pIdx] === str[tIdx])) {
      pIdx += 1;
      tIdx += 1;
    } else if (pIdx < pat.length && pat[pIdx] === "*") {
      starIdx = pIdx;
      matchIdx = tIdx;
      pIdx += 1;
    } else if (starIdx !== -1) {
      pIdx = starIdx + 1;
      matchIdx += 1;
      tIdx = matchIdx;
    } else {
      return false;
    }
  }

  while (pIdx < pat.length && pat[pIdx] === "*") {
    pIdx += 1;
  }
  return pIdx === pat.length;
}

export function matchesModelPattern(model: string, pattern: string): boolean {
  const cleanModel = (model || "").trim().toLowerCase();
  const cleanPat = (pattern || "").trim().toLowerCase();
  if (!cleanModel || !cleanPat) return false;
  return wildcardMatch(cleanModel, cleanPat);
}

function findBestRuleMatch(
  normalizedModel: string,
  candidates: ModelPricingRule[]
): ModelPricingRule | null {
  const nonEmpty = candidates.filter((r) => r.pattern.trim().length > 0);
  const exact = nonEmpty.find(
    (r) => r.pattern.trim().toLowerCase() === normalizedModel
  );
  if (exact) {
    return exact;
  }

  const sorted = [...nonEmpty].sort(
    (a, b) => b.pattern.replace(/\*/g, "").length - a.pattern.replace(/\*/g, "").length
  );
  for (const rule of sorted) {
    if (wildcardMatch(normalizedModel, rule.pattern)) {
      return rule;
    }
  }
  return null;
}

export function isDefaultRetiredModelPattern(modelOrPattern: string): boolean {
  const normalized = (modelOrPattern || "").trim().toLowerCase();
  if (isUnpriceablePlaceholderModel(normalized)) {
    return false;
  }
  return DEFAULT_RETIRED_MODEL_PATTERNS.some((pat) =>
    wildcardMatch(normalized, pat)
  );
}

export function getModelAvailability(
  model: string,
  rules: ModelPricingRule[] = [],
  signals?: Record<string, ModelAvailabilitySignal>,
  latestGlobalActivityMs = 0
): ModelAvailabilityStatus {
  if (isUnpriceablePlaceholderModel(model)) {
    return { status: "active", badge: null, reason: null };
  }
  const normalized = model.trim().toLowerCase();
  const matched = findBestRuleMatch(normalized, rules);
  if (matched?.retired === true) {
    return {
      status: "retired",
      badge: "Retired",
      reason: "Marked as retired / no longer available"
    };
  }
  if (matched?.retired === false) {
    return { status: "active", badge: null, reason: null };
  }

  if (isDefaultRetiredModelPattern(normalized)) {
    return {
      status: "retired",
      badge: "Retired",
      reason: "Legacy model family — no longer available"
    };
  }

  const sig = signals?.[normalized];
  if (
    sig &&
    sig.lastUnavailableErrorAtMs !== null &&
    sig.lastUnavailableErrorAtMs > sig.lastSeenAtMs
  ) {
    return {
      status: "unavailable",
      badge: "Unavailable",
      reason: `Auto-detected: server reported unavailable (${sig.lastUnavailableReason || "model error"})`
    };
  }

  if (
    latestGlobalActivityMs > 0 &&
    sig &&
    sig.lastSeenAtMs > 0 &&
    latestGlobalActivityMs - sig.lastSeenAtMs >= MODEL_INACTIVE_THRESHOLD_MS
  ) {
    const days = Math.floor(
      (latestGlobalActivityMs - sig.lastSeenAtMs) / (24 * 60 * 60 * 1000)
    );
    return {
      status: "inactive",
      badge: "Inactive",
      reason: `Not used for ${days}d before latest activity — may no longer be available`
    };
  }

  return { status: "active", badge: null, reason: null };
}

export function isModelRetired(
  model: string,
  rules: ModelPricingRule[] = [],
  signals?: Record<string, ModelAvailabilitySignal>,
  latestGlobalActivityMs = 0
): boolean {
  return (
    getModelAvailability(model, rules, signals, latestGlobalActivityMs).status !==
    "active"
  );
}

export function matchPricingRule(
  model: string,
  rules: ModelPricingRule[]
): ModelPricingRule | null {
  if (isUnpriceablePlaceholderModel(model)) {
    return null;
  }
  const normalized = model.trim().toLowerCase();
  const enabled = rules.filter((r) => r.enabled && r.pattern.trim().length > 0);
  return findBestRuleMatch(normalized, enabled);
}

export function getRemainingUnpricedModels(
  unpricedModels: string[],
  rules: ModelPricingRule[]
): string[] {
  return unpricedModels.filter(
    (m) => !isUnpriceablePlaceholderModel(m) && !matchPricingRule(m, rules)
  );
}

function createDefaultPricingRuleId(): string {
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function addPricingRuleForModel(
  rules: ModelPricingRule[],
  modelName: string,
  createId: () => string = createDefaultPricingRuleId
): ModelPricingRule[] {
  const trimmed = (modelName || "").trim();
  if (!trimmed || isUnpriceablePlaceholderModel(trimmed)) {
    return rules;
  }
  if (matchPricingRule(trimmed, rules)) {
    return rules;
  }
  const normalized = trimmed.toLowerCase();
  const disabledIdx = rules.findIndex(
    (r) => !r.enabled && r.pattern.trim().toLowerCase() === normalized
  );
  if (disabledIdx !== -1) {
    return rules.map((r, idx) =>
      idx === disabledIdx ? { ...r, enabled: true } : r
    );
  }
  const catalogMatch = matchPricingRule(trimmed, DEFAULT_PRICING_RULES);
  if (catalogMatch) {
    if (!rules.some((r) => r.id === catalogMatch.id)) {
      return [...rules, { ...catalogMatch, enabled: true }];
    }
    return [
      ...rules,
      {
        id: createId(),
        pattern: trimmed,
        label: trimmed,
        inputPer1M: catalogMatch.inputPer1M,
        cacheReadPer1M: catalogMatch.cacheReadPer1M,
        outputPer1M: catalogMatch.outputPer1M,
        enabled: true
      }
    ];
  }
  return [
    ...rules,
    {
      id: createId(),
      pattern: trimmed,
      label: trimmed,
      inputPer1M: 0,
      cacheReadPer1M: 0,
      outputPer1M: 0,
      enabled: true
    }
  ];
}

export interface StepCostEstimate {
  unpriced: boolean;
  inputUsd: number | null;
  cacheReadUsd: number | null;
  outputUsd: number | null;
  totalUsd: number | null;
  cacheSavingsUsd: number | null;
  matchedRule: ModelPricingRule | null;
}

export function estimateStepCost(
  tokens: {
    inputTokens: number;
    cacheReadTokens: number;
    outputTokens: number;
  },
  model: string,
  rules: ModelPricingRule[]
): StepCostEstimate {
  const rule = matchPricingRule(model, rules);
  if (!rule) {
    return {
      unpriced: true,
      inputUsd: null,
      cacheReadUsd: null,
      outputUsd: null,
      totalUsd: null,
      cacheSavingsUsd: null,
      matchedRule: null
    };
  }

  const inputUsd = (tokens.inputTokens / 1_000_000) * rule.inputPer1M;
  const cacheReadUsd = (tokens.cacheReadTokens / 1_000_000) * rule.cacheReadPer1M;
  const outputUsd = (tokens.outputTokens / 1_000_000) * rule.outputPer1M;
  const totalUsd = inputUsd + cacheReadUsd + outputUsd;
  const cacheSavingsUsd =
    (tokens.cacheReadTokens / 1_000_000) *
    Math.max(0, rule.inputPer1M - rule.cacheReadPer1M);

  return {
    unpriced: false,
    inputUsd,
    cacheReadUsd,
    outputUsd,
    totalUsd,
    cacheSavingsUsd,
    matchedRule: rule
  };
}

export interface AggregateCostResult {
  estimatedCostUsd: number | null;
  cacheSavingsUsd: number | null;
  unpricedModels: string[];
}

export function aggregateCosts(
  steps: Array<{
    model: string;
    inputTokens: number;
    cacheReadTokens: number;
    outputTokens: number;
  }>,
  rules: ModelPricingRule[]
): AggregateCostResult {
  let totalUsd = 0;
  let totalSavings = 0;
  let anyPriced = false;
  const unpricedSet = new Set<string>();

  for (const step of steps) {
    const est = estimateStepCost(step, step.model, rules);
    if (est.unpriced || est.totalUsd === null) {
      if (!isUnpriceablePlaceholderModel(step.model)) {
        unpricedSet.add(step.model.trim());
      }
    } else {
      anyPriced = true;
      totalUsd += est.totalUsd;
      totalSavings += est.cacheSavingsUsd ?? 0;
    }
  }

  return {
    estimatedCostUsd: anyPriced ? totalUsd : null,
    cacheSavingsUsd: anyPriced ? totalSavings : null,
    unpricedModels: Array.from(unpricedSet).sort()
  };
}
