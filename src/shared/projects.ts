export const UNASSIGNED_PROJECT_PATH = "Unassigned";
export const CONVERSATIONS_PROJECT_PATH = "Conversations";

export const OUTSIDE_OF_PROJECT_ID = "outside-of-project";
export const DEFAULT_CLI_PROJECT_ID = "default-cli-project";

export function isOutsideOfProjectId(
  projectId: string | null | undefined
): boolean {
  return (
    typeof projectId === "string" &&
    projectId.trim().toLowerCase() === OUTSIDE_OF_PROJECT_ID
  );
}

export function isDefaultCliProjectId(
  projectId: string | null | undefined
): boolean {
  return (
    typeof projectId === "string" &&
    projectId.trim().toLowerCase() === DEFAULT_CLI_PROJECT_ID
  );
}

export function isStandaloneProjectId(
  projectId: string | null | undefined
): boolean {
  return isOutsideOfProjectId(projectId) || isDefaultCliProjectId(projectId);
}

export function isStandaloneConversationsProject(
  projectPath: string | null | undefined
): boolean {
  return projectPath === CONVERSATIONS_PROJECT_PATH;
}

export function isUnassignedProject(
  projectPath: string | null | undefined
): boolean {
  return !projectPath || projectPath === UNASSIGNED_PROJECT_PATH;
}

export function isVirtualProjectPath(
  projectPath: string | null | undefined
): boolean {
  return (
    isUnassignedProject(projectPath) ||
    isStandaloneConversationsProject(projectPath)
  );
}

export function projectSubtitle(projectPath: string): string {
  if (isStandaloneConversationsProject(projectPath)) {
    return "Outside of project (standalone chats)";
  }
  if (isUnassignedProject(projectPath)) {
    return "No workspace path detected";
  }
  return projectPath;
}

export function projectScopeLabel(
  projectPath: string,
  projectName: string
): string {
  if (isStandaloneConversationsProject(projectPath)) {
    return "standalone Conversations";
  }
  if (isUnassignedProject(projectPath)) {
    return "Unassigned chats";
  }
  return `project "${projectName}"`;
}
