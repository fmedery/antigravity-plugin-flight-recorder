import { isStandaloneProjectId } from "../shared/projects.js";
import { sanitizePreviewText } from "../shared/redact.js";

export interface SidebarConversationTitle {
  title: string;
  isCustomTitle: boolean;
  projectId?: string;
  archived?: boolean;
}

export interface FetchConversationTitlesOptions {
  lsAddress?: string;
  csrfToken?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  maxPages?: number;
  pageSize?: number;
}

const DEFAULT_TIMEOUT_MS = 2500;
const CREATE_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_PAGES = 10;
const DEFAULT_PAGE_SIZE = 100;

export interface ConversationServiceAuthOptions {
  lsAddress?: string;
  csrfToken?: string;
}

export interface ConversationProjectMeta {
  projectId?: string;
  environmentId?: string;
}

export interface CreateConversationInput {
  prompt: string;
  title?: string;
  projectId?: string;
  environmentId?: string;
  model?: string;
  tags?: string[];
}

export function canUseConversationService(
  options: ConversationServiceAuthOptions = {}
): boolean {
  const lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim();
  const csrfToken = (options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim();
  return Boolean(csrfToken && isLoopbackAddress(lsAddress));
}

export function isLoopbackAddress(rawAddress: string): string | null {
  if (typeof rawAddress !== "string") return null;
  const trimmed = rawAddress.trim();
  if (!trimmed) return null;

  let rest = trimmed;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    if (!/^http:\/\//i.test(trimmed)) return null;
    rest = trimmed.slice("http://".length);
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^localhost:/i.test(trimmed)) {
    return null;
  }

  if (!rest || /[@?#]/.test(rest)) return null;
  rest = rest.replace(/\/+$/, "");
  if (!rest || rest.includes("/")) return null;

  let host: string;
  let portStr: string;

  const bracketMatch = /^\[([^\]]+)\]:(\d+)$/.exec(rest);
  if (bracketMatch) {
    host = bracketMatch[1].toLowerCase();
    portStr = bracketMatch[2];
  } else {
    const colonIdx = rest.lastIndexOf(":");
    if (colonIdx <= 0) return null;
    host = rest.slice(0, colonIdx).toLowerCase();
    portStr = rest.slice(colonIdx + 1);
    if (host.includes(":")) return null;
  }

  if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1") {
    return null;
  }
  if (!/^\d+$/.test(portStr)) return null;
  const port = Number(portStr);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }

  return `http://${host === "::1" ? "[::1]" : host}:${port}`;
}

export async function fetchSidebarConversationTitles(
  options: FetchConversationTitlesOptions = {}
): Promise<Map<string, SidebarConversationTitle>> {
  const result = new Map<string, SidebarConversationTitle>();

  const lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim();
  const csrfToken = (options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim();
  if (!lsAddress || !csrfToken) {
    return result;
  }

  const baseUrl = isLoopbackAddress(lsAddress);
  if (!baseUrl) {
    return result;
  }

  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    return result;
  }

  const timeoutMs =
    typeof options.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_TIMEOUT_MS;
  const maxPages =
    typeof options.maxPages === "number" && options.maxPages > 0
      ? Math.floor(options.maxPages)
      : DEFAULT_MAX_PAGES;
  const pageSize =
    typeof options.pageSize === "number" && options.pageSize > 0
      ? Math.min(100, Math.floor(options.pageSize))
      : DEFAULT_PAGE_SIZE;

  const endpoint = `${baseUrl}/product.v1.ConversationService/ListConversations`;
  const seenTokens = new Set<string>();
  let pageToken = "";

  for (let page = 0; page < maxPages; page++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof (timer as { unref?: () => void }).unref === "function") {
      (timer as { unref: () => void }).unref();
    }

    try {
      const bodyPayload: Record<string, unknown> = {
        pageSize,
        includeArchived: true
      };
      if (pageToken) {
        bodyPayload.pageToken = pageToken;
      }

      const res = await fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal
      });

      if (!res.ok) {
        break;
      }

      const data = (await res.json()) as {
        conversations?: unknown;
        nextPageToken?: unknown;
      };

      const list = Array.isArray(data?.conversations) ? data.conversations : [];
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const conv = item as {
          id?: unknown;
          metadata?: { projectId?: unknown };
          annotations?: { title?: unknown; archived?: unknown };
          state?: { summary?: unknown };
        };
        const id = typeof conv.id === "string" ? conv.id.trim() : "";
        if (!id) continue;

        const customTitle =
          typeof conv.annotations?.title === "string" ? conv.annotations.title.trim() : "";
        const summaryTitle =
          typeof conv.state?.summary === "string" ? conv.state.summary.trim() : "";
        const rawProjectId =
          typeof conv.metadata?.projectId === "string"
            ? conv.metadata.projectId.trim()
            : "";
        const isArchived = conv.annotations?.archived === true;

        const rawTitle = customTitle || summaryTitle;
        const cleanTitle = rawTitle ? sanitizePreviewText(rawTitle, 120) : "";
        if (!cleanTitle && !rawProjectId && !isArchived) continue;

        const entry: SidebarConversationTitle = {
          title: cleanTitle,
          isCustomTitle: Boolean(customTitle && cleanTitle),
          archived: isArchived
        };
        if (rawProjectId) {
          entry.projectId = rawProjectId;
        }
        result.set(id, entry);
      }

      const nextToken =
        typeof data?.nextPageToken === "string" ? data.nextPageToken.trim() : "";
      if (!nextToken || seenTokens.has(nextToken)) {
        break;
      }
      seenTokens.add(nextToken);
      pageToken = nextToken;
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  return result;
}

export async function fetchConversationProjectMeta(
  conversationId: string,
  options: {
    lsAddress?: string;
    csrfToken?: string;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  } = {}
): Promise<ConversationProjectMeta | null> {
  const trimmedId = typeof conversationId === "string" ? conversationId.trim() : "";
  if (!trimmedId) return null;

  const lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim();
  const csrfToken = (options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim();
  if (!lsAddress || !csrfToken) return null;

  const baseUrl = isLoopbackAddress(lsAddress);
  if (!baseUrl) return null;

  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== "function") return null;

  const timeoutMs =
    typeof options.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof (timer as { unref?: () => void }).unref === "function") {
    (timer as { unref: () => void }).unref();
  }

  try {
    const res = await fetchFn(
      `${baseUrl}/product.v1.ConversationService/GetConversation`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify({ conversationId: trimmedId }),
        signal: controller.signal
      }
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      metadata?: { projectId?: unknown; environmentId?: unknown };
    };
    const projectId =
      typeof data?.metadata?.projectId === "string"
        ? data.metadata.projectId.trim()
        : "";
    if (!projectId || isStandaloneProjectId(projectId)) return null;

    const environmentId =
      typeof data?.metadata?.environmentId === "string"
        ? data.metadata.environmentId.trim()
        : "";
    return {
      projectId,
      ...(environmentId ? { environmentId } : {})
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function createAntigravityConversation(
  input: CreateConversationInput,
  options: {
    lsAddress?: string;
    csrfToken?: string;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  } = {}
): Promise<{ conversationId: string; title: string | null }> {
  const lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim();
  const csrfToken = (options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim();
  if (!lsAddress || !csrfToken) {
    throw new Error("Antigravity ConversationService is unavailable (missing address or token).");
  }

  const baseUrl = isLoopbackAddress(lsAddress);
  if (!baseUrl) {
    throw new Error("Refusing to call non-loopback ConversationService address.");
  }

  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (!prompt) {
    throw new Error("Cannot create conversation with an empty prompt.");
  }

  const fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    throw new Error("Fetch API is unavailable.");
  }

  const body: Record<string, unknown> = {
    prompt: [{ text: prompt }]
  };

  const rawTitle = typeof input.title === "string" ? input.title.trim() : "";
  if (rawTitle) {
    body.title = sanitizePreviewText(rawTitle, 120);
  }

  const rawProjectId =
    typeof input.projectId === "string" ? input.projectId.trim() : "";
  if (rawProjectId && !isStandaloneProjectId(rawProjectId)) {
    body.projectId = rawProjectId;
    const rawEnvironmentId =
      typeof input.environmentId === "string" ? input.environmentId.trim() : "";
    if (rawEnvironmentId) {
      body.environmentId = rawEnvironmentId;
    }
  }

  if (Array.isArray(input.tags) && input.tags.length > 0) {
    const cleanTags = input.tags
      .map((t) => (typeof t === "string" ? t.trim() : ""))
      .filter(Boolean);
    if (cleanTags.length > 0) {
      body.tags = cleanTags;
    }
  }

  const rawModel = typeof input.model === "string" ? input.model.trim() : "";
  if (rawModel) {
    body.model = rawModel;
  }

  const timeoutMs =
    typeof options.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : CREATE_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof (timer as { unref?: () => void }).unref === "function") {
    (timer as { unref: () => void }).unref();
  }

  try {
    const res = await fetchFn(
      `${baseUrl}/product.v1.ConversationService/CreateConversation`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify(body),
        signal: controller.signal
      }
    );

    if (!res.ok) {
      throw new Error(`CreateConversation failed (HTTP ${res.status})`);
    }

    const data = (await res.json()) as {
      conversation?: {
        id?: unknown;
        annotations?: { title?: unknown };
        state?: { summary?: unknown };
      };
    };

    const conversationId =
      typeof data?.conversation?.id === "string"
        ? data.conversation.id.trim()
        : "";
    if (!conversationId) {
      throw new Error("CreateConversation returned no conversation ID.");
    }

    const customTitle =
      typeof data?.conversation?.annotations?.title === "string"
        ? data.conversation.annotations.title.trim()
        : "";
    const summaryTitle =
      typeof data?.conversation?.state?.summary === "string"
        ? data.conversation.state.summary.trim()
        : "";
    const title = customTitle || summaryTitle || null;

    return { conversationId, title };
  } finally {
    clearTimeout(timer);
  }
}
