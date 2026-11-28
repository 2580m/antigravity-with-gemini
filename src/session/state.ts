import path from "node:path";
import fs from "node:fs";
import { getStateDir, readJsonIfExists, writeSecureJson } from "../config/paths.js";

export type ConversationMode = "long-chat" | "gem";

export type ConversationReason = "existing-long-chat" | "gem" | "new-workspace";

export type ProtocolState =
  | "INIT"
  | "PLAN_RECEIVED"
  | "EXECUTING"
  | "EXECUTED_LOCAL"
  | "EXECUTED_SENT"
  | "DONE"
  | "BLOCKED";

export type WaitingFor = "none" | "GEMINI_PLAN" | "GEMINI_REVIEW" | "USER";

export const PROTOCOL_STATES: readonly ProtocolState[] = [
  "INIT",
  "PLAN_RECEIVED",
  "EXECUTING",
  "EXECUTED_LOCAL",
  "EXECUTED_SENT",
  "DONE",
  "BLOCKED",
];

export const WAITING_FOR: readonly WaitingFor[] = ["none", "GEMINI_PLAN", "GEMINI_REVIEW", "USER"];

export interface TaskCheckpoint {
  taskId: string;
  iteration: number;
  protocolState: ProtocolState;
  waitingFor: WaitingFor;
  originalGoal?: string;
  completedSubtasks?: string;
  knownIssues?: string;
  nextExpectedStep?: string;
  chatUrl?: string;
  gemUrl?: string;
  updatedAt: string;
}

export interface SavedSession {
  url?: string;
  title?: string;
  taskId?: string;
  iteration?: number;
  lastState?: string;
  savedAt: string;
  conversationMode?: ConversationMode;
  gemUrl?: string;
  connectorName?: string;
  checkpoint?: TaskCheckpoint;
}

export interface SessionPatch {
  url?: string;
  title?: string;
  taskId?: string;
  iteration?: number;
  lastState?: string;
  conversationMode?: ConversationMode;
  gemUrl?: string;
  connectorName?: string;
  checkpoint?: Partial<TaskCheckpoint> & { protocolState?: ProtocolState };
  clearCheckpoint?: boolean;
}

export interface ConversationView {
  mode: ConversationMode;
  reason: ConversationReason;
  gemUrl: string | null;
  gemReady: boolean;
  chatUrl: string | null;
  connectorName: string | null;
  /** Whether to resume this chat for a new task instead of starting one from the Gem. */
  reuseSavedChat: boolean;
}

export function sessionFile(workspaceId: string): string {
  return path.join(getStateDir(), "sessions", `${workspaceId}.json`);
}

export function readSession(workspaceId: string): SavedSession | null {
  return readJsonIfExists<SavedSession>(sessionFile(workspaceId));
}

export function writeSession(workspaceId: string, session: SavedSession): SavedSession {
  writeSecureJson(sessionFile(workspaceId), session);
  return session;
}

export function normalizeGemUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.origin !== "https://gemini.google.com" || parsed.username || parsed.password) return null;
    const match = parsed.pathname.match(/^\/gem\/([a-zA-Z0-9_-]+)\/?$/);
    if (!match) return null;
    return `${parsed.origin}/gem/${match[1]}`;
  } catch {
    return null;
  }
}

export function gemIdFromUrl(url: string): string | null {
  const normalized = normalizeGemUrl(url);
  return normalized ? normalized.slice(normalized.lastIndexOf("/") + 1) : null;
}

export function resolveConversation(session: SavedSession | null): ConversationView {
  if (!session) {
    return {
      mode: "long-chat",
      reason: "new-workspace",
      gemUrl: null,
      gemReady: false,
      chatUrl: null,
      connectorName: null,
      reuseSavedChat: false,
    };
  }

  const gemUrl = session.gemUrl ? normalizeGemUrl(session.gemUrl) : null;
  const useGem = session.conversationMode === "gem" || (!session.conversationMode && Boolean(gemUrl));
  return {
    mode: useGem ? "gem" : "long-chat",
    reason: useGem ? "gem" : "existing-long-chat",
    gemUrl: useGem ? gemUrl : null,
    gemReady: useGem && Boolean(gemUrl),
    chatUrl: session.url ?? null,
    connectorName: session.connectorName ?? null,
    reuseSavedChat: !useGem && Boolean(session.url),
  };
}

const CHECKPOINT_LIMITS = {
  originalGoal: 500,
  completedSubtasks: 800,
  knownIssues: 800,
  nextExpectedStep: 400,
} as const;

function capCheckpointText(value: string | undefined, max: number): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
}

function validateGemUrl(url: string | undefined): string | undefined {
  if (url === undefined) return undefined;
  const normalized = normalizeGemUrl(url);
  if (!normalized) {
    throw new Error("Gem URL must look like https://gemini.google.com/gem/<id>");
  }
  return normalized;
}

export function mergeSession(previous: SavedSession | null, patch: SessionPatch): SavedSession {
  const conversationMode = patch.conversationMode ?? previous?.conversationMode;
  const gemUrl = validateGemUrl(patch.gemUrl ?? previous?.gemUrl);

  const url = patch.url ?? previous?.url;
  const hasChat = Boolean(url);
  const hasTask = Boolean(patch.taskId ?? previous?.taskId);
  const hasCheckpoint = Boolean(patch.checkpoint || patch.clearCheckpoint || previous?.checkpoint);
  if (!hasChat && !gemUrl && !conversationMode && !hasTask && !hasCheckpoint) {
    throw new Error("nothing to save: pass --url, --gem-url, or --mode");
  }

  let checkpoint = previous?.checkpoint;
  if (patch.clearCheckpoint) {
    checkpoint = undefined;
  } else if (patch.checkpoint) {
    const taskId = patch.checkpoint.taskId ?? patch.taskId ?? previous?.checkpoint?.taskId ?? previous?.taskId;
    const iteration =
      patch.checkpoint.iteration ??
      patch.iteration ??
      previous?.checkpoint?.iteration ??
      previous?.iteration ??
      0;
    const protocolState = patch.checkpoint.protocolState ?? previous?.checkpoint?.protocolState;
    if (!taskId || !protocolState) {
      throw new Error("checkpoint requires task id and protocol state");
    }
    if (!PROTOCOL_STATES.includes(protocolState)) {
      throw new Error(`protocol-state must be one of ${PROTOCOL_STATES.join(", ")}`);
    }
    const waitingFor = patch.checkpoint.waitingFor ?? previous?.checkpoint?.waitingFor ?? "none";
    if (!WAITING_FOR.includes(waitingFor)) {
      throw new Error(`waiting-for must be one of ${WAITING_FOR.join(", ")}`);
    }
    checkpoint = {
      taskId,
      iteration,
      protocolState,
      waitingFor,
      originalGoal: capCheckpointText(
        patch.checkpoint.originalGoal ?? previous?.checkpoint?.originalGoal,
        CHECKPOINT_LIMITS.originalGoal
      ),
      completedSubtasks: capCheckpointText(
        patch.checkpoint.completedSubtasks ?? previous?.checkpoint?.completedSubtasks,
        CHECKPOINT_LIMITS.completedSubtasks
      ),
      knownIssues: capCheckpointText(
        patch.checkpoint.knownIssues ?? previous?.checkpoint?.knownIssues,
        CHECKPOINT_LIMITS.knownIssues
      ),
      nextExpectedStep: capCheckpointText(
        patch.checkpoint.nextExpectedStep ?? previous?.checkpoint?.nextExpectedStep,
        CHECKPOINT_LIMITS.nextExpectedStep
      ),
      chatUrl: patch.checkpoint.chatUrl ?? previous?.checkpoint?.chatUrl ?? url,
      gemUrl: validateGemUrl(patch.checkpoint.gemUrl ?? previous?.checkpoint?.gemUrl) ?? gemUrl,
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    url,
    title: patch.title ?? previous?.title,
    taskId: patch.taskId ?? previous?.taskId,
    iteration: patch.iteration ?? previous?.iteration,
    lastState: patch.lastState ?? previous?.lastState,
    conversationMode,
    gemUrl,
    connectorName: patch.connectorName ?? previous?.connectorName,
    checkpoint,
    savedAt: new Date().toISOString(),
  };
}

/** Drop the current chat pointer while keeping the Gem binding. */
export function clearChatPointer(workspaceId: string): { cleared: boolean; keptGem: boolean } {
  const previous = readSession(workspaceId);
  if (!previous) return { cleared: false, keptGem: false };
  const view = resolveConversation(previous);
  if (view.mode === "gem" && view.gemUrl) {
    writeSession(workspaceId, {
      conversationMode: "gem",
      gemUrl: view.gemUrl,
      connectorName: previous.connectorName,
      checkpoint: previous.checkpoint,
      savedAt: new Date().toISOString(),
    });
    return { cleared: true, keptGem: true };
  }
  fs.rmSync(sessionFile(workspaceId), { force: true });
  return { cleared: true, keptGem: false };
}
