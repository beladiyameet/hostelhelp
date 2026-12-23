export const DRAFT_STORAGE_PREFIX = "hh.msg-draft.v1:";
export const MAX_REPLY_EXCERPT_LENGTH = 140;

export function buildMessageDraftKey(userId: string, conversationId: string): string {
  return `${DRAFT_STORAGE_PREFIX}${userId}:${conversationId}`;
}

export function loadMessageDraft(userId: string, conversationId: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(buildMessageDraftKey(userId, conversationId)) ?? "";
  } catch {
    return "";
  }
}

export function saveMessageDraft(userId: string, conversationId: string, body: string): void {
  if (typeof window === "undefined") return;
  try {
    const key = buildMessageDraftKey(userId, conversationId);
    if (!body.trim()) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, body.slice(0, 2000));
    }
  } catch {
    // Gracefully ignore unavailable or full localStorage.
  }
}

export function clearMessageDraft(userId: string, conversationId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(buildMessageDraftKey(userId, conversationId));
  } catch {
    // Ignore storage failures.
  }
}

export function clearAllUserMessageDrafts(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    const prefix = `${DRAFT_STORAGE_PREFIX}${userId}:`;
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefix)) toRemove.push(k);
    }
    for (const k of toRemove) window.localStorage.removeItem(k);
  } catch {
    // Ignore storage failures.
  }
}

export function formatReplyExcerpt(body: string): string {
  const collapsed = body.replace(/\s+/g, " ").trim();
  if (collapsed.length <= MAX_REPLY_EXCERPT_LENGTH) return collapsed;
  return `${collapsed.slice(0, MAX_REPLY_EXCERPT_LENGTH - 1).trimEnd()}…`;
}
