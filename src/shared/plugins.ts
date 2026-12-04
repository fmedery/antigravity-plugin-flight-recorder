import type { PluginSkillOrigin, PluginSkillScope } from "./types.js";

export interface PluginOriginScopeMeta {
  scopeLabel: string | null;
  provenanceLabel: string | null;
  badgeText: string | null;
  badgeTone: "neutral" | "info" | null;
  badgeTitle: string | null;
}

/**
 * Formats plugin/skill provenance (Built-in vs External) and scope (Project vs Global)
 * into consistent labels and quiet UI badge metadata.
 */
export function formatPluginOriginScope(
  origin?: PluginSkillOrigin,
  scope?: PluginSkillScope
): PluginOriginScopeMeta {
  if (origin === "builtin" || scope === "builtin") {
    return {
      scopeLabel: "Built-in",
      provenanceLabel: "Built-in",
      badgeText: "Built-in",
      badgeTone: "neutral",
      badgeTitle:
        "Built-in Antigravity plugin or skill (ships with Antigravity; cannot be uninstalled, only disabled)"
    };
  }
  if (scope === "project") {
    return {
      scopeLabel: "Project",
      provenanceLabel: "External · Project",
      badgeText: "Project",
      badgeTone: "info",
      badgeTitle:
        "Project-scoped customization loaded from this workspace (e.g. .agents/)"
    };
  }
  if (scope === "mixed") {
    return {
      scopeLabel: "Project + Global",
      provenanceLabel: "External · Project + Global",
      badgeText: "Project + Global",
      badgeTone: "info",
      badgeTitle:
        "Loaded from both project-scoped (.agents/) and global user directories across sessions"
    };
  }
  if (scope === "global" || origin === "external") {
    return {
      scopeLabel: "Global",
      provenanceLabel: "External · Global",
      badgeText: null,
      badgeTone: null,
      badgeTitle: null
    };
  }
  return {
    scopeLabel: null,
    provenanceLabel: null,
    badgeText: null,
    badgeTone: null,
    badgeTitle: null
  };
}
