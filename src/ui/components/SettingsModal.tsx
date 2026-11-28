import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  addPricingRuleForModel,
  DEFAULT_PRICING_RULES,
  describePricingRuleSource,
  getModelAvailability,
  getRemainingUnpricedModels,
  isDefaultRetiredModelPattern,
  matchPricingRule,
  matchesModelPattern,
  type PricingRuleSourceBadge
} from "../../shared/pricing";
import type {
  ModelAvailabilitySignal,
  ModelAvailabilityStatus,
  ModelPricingRule
} from "../../shared/types";

interface Props {
  rules: ModelPricingRule[];
  unpricedModels: string[];
  modelSignals?: Record<string, ModelAvailabilitySignal>;
  latestGlobalActivityMs?: number;
  saving: boolean;
  onClose: () => void;
  onSave: (rules: ModelPricingRule[]) => Promise<void>;
}

function resolveRuleAutoStatus(
  pattern: string,
  modelSignals?: Record<string, ModelAvailabilitySignal>,
  latestGlobalActivityMs = 0
): ModelAvailabilityStatus {
  if (isDefaultRetiredModelPattern(pattern)) {
    return {
      status: "retired",
      badge: "Retired",
      reason: "Legacy model family — no longer available"
    };
  }
  if (modelSignals) {
    let bestInactive: ModelAvailabilityStatus | null = null;
    for (const modelName of Object.keys(modelSignals)) {
      if (!matchesModelPattern(modelName, pattern)) continue;
      const st = getModelAvailability(
        modelName,
        [],
        modelSignals,
        latestGlobalActivityMs
      );
      if (st.status === "unavailable") return st;
      if (st.status === "inactive" && !bestInactive) bestInactive = st;
    }
    if (bestInactive) return bestInactive;
  }
  return { status: "active", badge: null, reason: null };
}

interface RuleDisplayMeta {
  sourceMeta: PricingRuleSourceBadge;
  isFlagged: boolean;
  badgeLabel: string | null;
  badgeTitle: string;
  autoBadge: string | null;
}

function resolveRuleDisplayMeta(
  rule: ModelPricingRule,
  modelSignals?: Record<string, ModelAvailabilitySignal>,
  latestGlobalActivityMs = 0
): RuleDisplayMeta {
  const sourceMeta = describePricingRuleSource(rule);
  const autoStatus = resolveRuleAutoStatus(
    rule.pattern,
    modelSignals,
    latestGlobalActivityMs
  );
  const isFlagged =
    rule.retired === true ||
    (rule.retired === undefined && Boolean(autoStatus.badge));
  const badgeLabel =
    rule.retired === true
      ? "Retired"
      : rule.retired === undefined
        ? autoStatus.badge
        : null;
  const badgeTitle =
    rule.retired === true
      ? "Marked as retired / no longer available"
      : autoStatus.reason ?? "Mark model as no longer available";
  return {
    sourceMeta,
    isFlagged,
    badgeLabel,
    badgeTitle,
    autoBadge: autoStatus.badge
  };
}

export const SettingsModal: React.FC<Props> = ({
  rules,
  unpricedModels,
  modelSignals,
  latestGlobalActivityMs = 0,
  saving,
  onClose,
  onSave
}) => {
  const [draft, setDraft] = useState<ModelPricingRule[]>(() =>
    rules.map((r) => ({ ...r }))
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [showRetired, setShowRetired] = useState<boolean>(() => {
    if (rules.length === 0) return true;
    const hasActiveRule = rules.some(
      (rule) =>
        !resolveRuleDisplayMeta(rule, modelSignals, latestGlobalActivityMs)
          .isFlagged
    );
    return !hasActiveRule;
  });
  const [sessionPinnedIds, setSessionPinnedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [pendingFocus, setPendingFocus] = useState<{
    ruleId: string;
    field: "input" | "pattern";
  } | null>(null);

  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const patternRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  useEffect(() => {
    if (!pendingFocus) return;
    const targetMap =
      pendingFocus.field === "input" ? inputRefs.current : patternRefs.current;
    const el = targetMap.get(pendingFocus.ruleId);
    if (el) {
      const row = el.closest("tr");
      if (row && typeof row.scrollIntoView === "function") {
        row.scrollIntoView({ block: "nearest" });
      } else if (typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ block: "nearest" });
      }
      el.focus();
      el.select();
    }
    setPendingFocus(null);
  }, [pendingFocus, draft]);

  const pinRuleId = (id: string) => {
    setSessionPinnedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const updateRule = (id: string, patch: Partial<ModelPricingRule>) => {
    setDraft((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    if (patch.retired !== undefined) {
      pinRuleId(id);
    }
  };

  const addEmptyRule = (modelName?: string) => {
    const newId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (modelName !== undefined) {
      const trimmed = modelName.trim();
      if (!trimmed) return;
      const normalized = trimmed.toLowerCase();
      const existingMatch = matchPricingRule(trimmed, draft);
      const disabledMatch = existingMatch
        ? null
        : draft.find(
            (r) => !r.enabled && r.pattern.trim().toLowerCase() === normalized
          );
      const targetRule = existingMatch ?? disabledMatch;
      const targetId = targetRule?.id ?? newId;

      setDraft((prev) => addPricingRuleForModel(prev, trimmed, () => newId));
      pinRuleId(targetId);

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const pat = (targetRule?.pattern ?? trimmed).toLowerCase();
        const lbl = (targetRule?.label ?? trimmed).toLowerCase();
        if (!pat.includes(q) && !lbl.includes(q)) {
          setSearchQuery("");
        }
      }
      setPendingFocus({ ruleId: targetId, field: "input" });
      return;
    }

    setDraft((prev) => [
      ...prev,
      {
        id: newId,
        pattern: "gemini-*",
        label: "Custom Model",
        inputPer1M: 0,
        cacheReadPer1M: 0,
        outputPer1M: 0,
        enabled: true
      }
    ]);
    pinRuleId(newId);
    if (searchQuery.trim()) {
      setSearchQuery("");
    }
    setPendingFocus({ ruleId: newId, field: "pattern" });
  };

  const removeRule = (id: string) => {
    setDraft((prev) => prev.filter((item) => item.id !== id));
    setSessionPinnedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const resetDefaults = () => {
    setDraft(DEFAULT_PRICING_RULES.map((r) => ({ ...r })));
    setSessionPinnedIds(new Set());
    setSearchQuery("");
    setShowRetired(true);
  };

  const actionableUnpriced = getRemainingUnpricedModels(unpricedModels, draft);

  const rowEntries = useMemo(
    () =>
      draft.map((rule) => ({
        rule,
        ...resolveRuleDisplayMeta(rule, modelSignals, latestGlobalActivityMs)
      })),
    [draft, modelSignals, latestGlobalActivityMs]
  );

  const retiredCount = useMemo(
    () => rowEntries.filter((entry) => entry.isFlagged).length,
    [rowEntries]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = useMemo(
    () =>
      rowEntries.filter(({ rule, isFlagged }) => {
        if (!showRetired && isFlagged && !sessionPinnedIds.has(rule.id)) {
          return false;
        }
        if (normalizedQuery) {
          const patMatch = rule.pattern.toLowerCase().includes(normalizedQuery);
          const lblMatch = rule.label.toLowerCase().includes(normalizedQuery);
          if (!patMatch && !lblMatch) return false;
        }
        return true;
      }),
    [rowEntries, showRetired, sessionPinnedIds, normalizedQuery]
  );

  const handleSave = async () => {
    const cleaned = draft
      .filter((r) => r.pattern.trim().length > 0)
      .map((r) => ({
        ...r,
        pattern: r.pattern.trim(),
        label: r.label.trim() || r.pattern.trim(),
        inputPer1M: Number.isFinite(r.inputPer1M) ? Math.max(0, r.inputPer1M) : 0,
        cacheReadPer1M: Number.isFinite(r.cacheReadPer1M)
          ? Math.max(0, r.cacheReadPer1M)
          : 0,
        outputPer1M: Number.isFinite(r.outputPer1M)
          ? Math.max(0, r.outputPer1M)
          : 0,
        ...(typeof r.retired === "boolean" ? { retired: r.retired } : {})
      }));
    await onSave(cleaned);
    onClose();
  };

  const isFiltered = visibleRows.length !== draft.length;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="USD Pricing Settings">
      <div className="modal-card">
        <div className="modal-header">
          <strong style={{ fontSize: 15 }}>Model USD Pricing (per 1M tokens)</strong>
          <div style={{ fontSize: 12, color: "var(--txt-secondary)", marginTop: 2 }}>
            Local API-equivalent estimates only — never live-fetched and not Antigravity plan or AI-credit billing. Unavailable/retired models are auto-detected (use <strong>Retired</strong> to override).
          </div>
        </div>

        <div className="pricing-source-note">
          <strong>Price sources:</strong> Built-in defaults (<code>Gemini API</code>,{" "}
          <code>Anthropic API</code>) are static public API standard-tier (≤200k)
          reference rates bundled with Flight Recorder. Unlisted models remain{" "}
          <code>Unpriced</code>, and newly added rules start at <code>$0</code> so
          you explicitly enter your own rates.
        </div>

        {actionableUnpriced.length > 0 && (
          <div className="pricing-unpriced-banner">
            <span style={{ fontWeight: 600 }}>Unpriced models detected:</span>
            {actionableUnpriced.map((m) => {
              const avail = getModelAvailability(
                m,
                draft,
                modelSignals,
                latestGlobalActivityMs
              );
              return (
                <button
                  key={m}
                  type="button"
                  className="btn btn-sm"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                  title={avail.reason || `Add a pricing rule for ${m}`}
                  onClick={() => addEmptyRule(m)}
                >
                  <span>+ Add rate for {m}</span>
                  {avail.badge && (
                    <span className="model-retired-tag">{avail.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="pricing-table-toolbar">
          <input
            type="search"
            className="input-field pricing-filter-input"
            placeholder="Filter rules by pattern or label..."
            aria-label="Filter pricing rules"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 12, color: "var(--txt-secondary)" }}>
              {isFiltered
                ? `${visibleRows.length} of ${draft.length} rules`
                : `${draft.length} ${draft.length === 1 ? "rule" : "rules"}`}
            </span>
            {retiredCount > 0 && (
              <label className="pricing-retired-toggle">
                <input
                  type="checkbox"
                  checked={showRetired}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setShowRetired(checked);
                    if (!checked) {
                      setSessionPinnedIds(new Set());
                    }
                  }}
                />
                <span>Show retired ({retiredCount})</span>
              </label>
            )}
          </div>
        </div>

        <div className="pricing-table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>On</th>
                <th title="Optional manual override (auto-detected otherwise)">Retired</th>
                <th>Model Pattern</th>
                <th>Label</th>
                <th title="Whether this rate is a built-in static API reference or user-defined">Source</th>
                <th className="text-right">Input $/1M</th>
                <th className="text-right">Cache $/1M</th>
                <th className="text-right">Output $/1M</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="pricing-empty-row">
                    {draft.length === 0 ? (
                      <span>
                        No pricing rules yet. Click <strong>+ Add Model Rule</strong> or pick an unpriced model above.
                      </span>
                    ) : normalizedQuery ? (
                      <span>
                        No rules match &ldquo;{searchQuery.trim()}&rdquo;.{" "}
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ marginLeft: 6 }}
                          onClick={() => setSearchQuery("")}
                        >
                          Clear filter
                        </button>
                      </span>
                    ) : (
                      <span>
                        All {retiredCount} rules are marked retired.{" "}
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ marginLeft: 6 }}
                          onClick={() => setShowRetired(true)}
                        >
                          Show retired
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ rule, sourceMeta, isFlagged, badgeLabel, badgeTitle, autoBadge }) => (
                  <tr
                    key={rule.id}
                    className={isFlagged ? "pricing-row-retired" : undefined}
                  >
                    <td>
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) =>
                          updateRule(rule.id, { enabled: e.target.checked })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={isFlagged}
                        aria-label={`Mark ${rule.label || rule.pattern} as retired`}
                        title={
                          rule.retired === undefined && autoBadge
                            ? `Auto-detected (${autoBadge}) — uncheck to mark active`
                            : "Manual override: mark model as no longer available"
                        }
                        onChange={(e) =>
                          updateRule(rule.id, { retired: e.target.checked })
                        }
                      />
                    </td>
                    <td>
                      <input
                        ref={(el) => {
                          if (el) patternRefs.current.set(rule.id, el);
                          else patternRefs.current.delete(rule.id);
                        }}
                        type="text"
                        className="input-field"
                        style={{ width: "100%", minWidth: 185 }}
                        value={rule.pattern}
                        onChange={(e) =>
                          updateRule(rule.id, { pattern: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <input
                          type="text"
                          className="input-field"
                          style={{ flex: 1, minWidth: 155 }}
                          value={rule.label}
                          onChange={(e) =>
                            updateRule(rule.id, { label: e.target.value })
                          }
                        />
                        {badgeLabel && (
                          <span
                            className="badge badge-retired"
                            title={badgeTitle}
                          >
                            {badgeLabel}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          sourceMeta.kind === "builtin"
                            ? "badge-source-builtin"
                            : "badge-source-custom"
                        }`}
                        title={sourceMeta.detail}
                      >
                        {sourceMeta.label}
                      </span>
                    </td>
                    <td className="text-right">
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(rule.id, el);
                          else inputRefs.current.delete(rule.id);
                        }}
                        type="number"
                        step="0.01"
                        min="0"
                        className="input-field text-right tabular"
                        style={{ width: 78 }}
                        value={rule.inputPer1M}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            inputPer1M: parseFloat(e.target.value) || 0
                          })
                        }
                      />
                    </td>
                    <td className="text-right">
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        className="input-field text-right tabular"
                        style={{ width: 78 }}
                        value={rule.cacheReadPer1M}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            cacheReadPer1M: parseFloat(e.target.value) || 0
                          })
                        }
                      />
                    </td>
                    <td className="text-right">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="input-field text-right tabular"
                        style={{ width: 78 }}
                        value={rule.outputPer1M}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            outputPer1M: parseFloat(e.target.value) || 0
                          })
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => removeRule(rule.id)}
                        title="Remove rule"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="modal-footer">
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className="btn" onClick={() => addEmptyRule()}>
              + Add Model Rule
            </button>
            <button type="button" className="btn" onClick={resetDefaults}>
              Reset Defaults
            </button>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? "Saving..." : "Save Pricing"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
