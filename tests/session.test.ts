import { afterEach, describe, expect, it } from "vitest";
import {
  clearChatPointer,
  mergeSession,
  normalizeGemUrl,
  gemIdFromUrl,
  readSession,
  resolveConversation,
  writeSession,
} from "../src/session/state.js";
import { cleanup, makeTmpDir } from "./helpers.js";

const GEM = "https://gemini.google.com/gem/6a94399430e0";

describe("normalizeGemUrl", () => {
  it("accepts a Gem URL and strips extras", () => {
    expect(normalizeGemUrl(`${GEM}/`)).toBe(GEM);
    expect(normalizeGemUrl("https://gemini.google.com/gem/abc_123?foo=1#details")).toBe(
      "https://gemini.google.com/gem/abc_123"
    );
    expect(gemIdFromUrl(GEM)).toBe("6a94399430e0");
  });

  it("rejects a chat URL, another origin, or credentials in the URL", () => {
    expect(normalizeGemUrl("https://gemini.google.com/app/abc123")).toBeNull();
    expect(normalizeGemUrl("https://gemini.google.com/gem/")).toBeNull();
    expect(normalizeGemUrl("https://example.com/gem/abc123")).toBeNull();
    expect(normalizeGemUrl("http://gemini.google.com/gem/abc123")).toBeNull();
    expect(normalizeGemUrl("https://gemini.google.com:444/gem/abc123")).toBeNull();
    expect(normalizeGemUrl("https://user@gemini.google.com/gem/abc123")).toBeNull();
  });
});

describe("resolveConversation", () => {
  it("defaults to long-chat for a new workspace", () => {
    const view = resolveConversation(null);
    expect(view.mode).toBe("long-chat");
    expect(view.reason).toBe("new-workspace");
    expect(view.reuseSavedChat).toBe(false);
    expect(view.gemReady).toBe(false);
  });

  it("keeps a legacy session file on long-chat and does not migrate", () => {
    const view = resolveConversation({
      url: "https://gemini.google.com/app/old-chat",
      savedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(view.mode).toBe("long-chat");
    expect(view.reason).toBe("existing-long-chat");
    expect(view.reuseSavedChat).toBe(true);
    expect(view.chatUrl).toBe("https://gemini.google.com/app/old-chat");
  });

  it("lets an explicit long-chat choice win over a saved Gem URL", () => {
    const view = resolveConversation({
      conversationMode: "long-chat",
      gemUrl: GEM,
      url: "https://gemini.google.com/app/keep",
      savedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(view.mode).toBe("long-chat");
    expect(view.reuseSavedChat).toBe(true);
  });

  it("uses the Gem when its URL is stored", () => {
    const view = resolveConversation({
      gemUrl: GEM,
      url: "https://gemini.google.com/app/thread-1",
      connectorName: "Antigravity with Gemini · Demo",
      savedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(view.mode).toBe("gem");
    expect(view.gemReady).toBe(true);
    expect(view.reuseSavedChat).toBe(false);
    expect(view.connectorName).toBe("Antigravity with Gemini · Demo");
  });
});

describe("mergeSession", () => {
  it("keeps Gem fields when only the chat URL is updated", () => {
    const next = mergeSession(
      {
        conversationMode: "gem",
        gemUrl: GEM,
        connectorName: "Antigravity with Gemini · Demo",
        url: "https://gemini.google.com/app/old",
        savedAt: "2026-01-01T00:00:00.000Z",
      },
      { url: "https://gemini.google.com/app/new", taskId: "a2g_ab12", iteration: 1 }
    );
    expect(next.gemUrl).toBe(GEM);
    expect(next.conversationMode).toBe("gem");
    expect(next.url).toBe("https://gemini.google.com/app/new");
    expect(next.connectorName).toBe("Antigravity with Gemini · Demo");
    expect(next.taskId).toBe("a2g_ab12");
  });

  it("writes and clears a checkpoint without dropping the chat URL", () => {
    const withCheckpoint = mergeSession(
      {
        url: "https://gemini.google.com/app/keep",
        taskId: "a2g_ab12",
        iteration: 7,
        savedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        checkpoint: {
          protocolState: "EXECUTED_SENT",
          waitingFor: "GEMINI_REVIEW",
          originalGoal: "dark mode",
          nextExpectedStep: "wait for review",
        },
      }
    );
    expect(withCheckpoint.url).toBe("https://gemini.google.com/app/keep");
    expect(withCheckpoint.checkpoint?.protocolState).toBe("EXECUTED_SENT");
    expect(withCheckpoint.checkpoint?.waitingFor).toBe("GEMINI_REVIEW");
    expect(withCheckpoint.checkpoint?.taskId).toBe("a2g_ab12");
    const cleared = mergeSession(withCheckpoint, { clearCheckpoint: true });
    expect(cleared.checkpoint).toBeUndefined();
    expect(cleared.url).toBe("https://gemini.google.com/app/keep");
  });

  it("keeps an existing checkpoint when only the chat URL is updated", () => {
    const previous = mergeSession(
      {
        url: "https://gemini.google.com/app/keep",
        taskId: "a2g_ab12",
        iteration: 7,
        savedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        checkpoint: {
          protocolState: "EXECUTED_SENT",
          waitingFor: "GEMINI_REVIEW",
          originalGoal: "dark mode",
        },
      }
    );
    const next = mergeSession(previous, { url: "https://gemini.google.com/app/new" });
    expect(next.url).toBe("https://gemini.google.com/app/new");
    expect(next.checkpoint?.protocolState).toBe("EXECUTED_SENT");
    expect(next.checkpoint?.originalGoal).toBe("dark mode");
  });

  it("caps checkpoint text so it cannot become a log dump", () => {
    const next = mergeSession(
      {
        url: "https://gemini.google.com/app/keep",
        taskId: "a2g_ab12",
        savedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        checkpoint: {
          protocolState: "PLAN_RECEIVED",
          originalGoal: "x".repeat(600),
        },
      }
    );
    expect(next.checkpoint?.originalGoal?.length).toBeLessThanOrEqual(501);
    expect(next.checkpoint?.originalGoal?.endsWith("…")).toBe(true);
  });

  it("leaves legacy sessions without a checkpoint unchanged", () => {
    const next = mergeSession(
      {
        url: "https://gemini.google.com/app/old",
        taskId: "a2g_aa01",
        iteration: 2,
        lastState: "EXECUTED",
        savedAt: "2026-01-01T00:00:00.000Z",
      },
      { iteration: 3, lastState: "EXECUTED" }
    );
    expect(next.checkpoint).toBeUndefined();
    expect(next.taskId).toBe("a2g_aa01");
  });

  it("rejects a chat URL as the Gem URL", () => {
    expect(() =>
      mergeSession(null, {
        conversationMode: "gem",
        gemUrl: "https://gemini.google.com/app/nope",
      })
    ).toThrow(/Gem URL/);
  });
});

describe("clearChatPointer", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs) cleanup(dir);
    dirs.length = 0;
    delete process.env.A2G_STATE_DIR;
  });

  it("keeps the Gem binding in Gem mode", () => {
    const dir = makeTmpDir("session-clear");
    dirs.push(dir);
    process.env.A2G_STATE_DIR = dir;
    writeSession("abc123abc123", {
      conversationMode: "gem",
      gemUrl: GEM,
      url: "https://gemini.google.com/app/gone",
      connectorName: "Antigravity with Gemini · Demo",
      checkpoint: {
        taskId: "a2g_ab12",
        iteration: 4,
        protocolState: "EXECUTED_SENT",
        waitingFor: "GEMINI_REVIEW",
        originalGoal: "dark mode",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      savedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(clearChatPointer("abc123abc123")).toEqual({ cleared: true, keptGem: true });
    const saved = readSession("abc123abc123");
    expect(saved?.gemUrl).toBe(GEM);
    expect(saved?.url).toBeUndefined();
    expect(saved?.checkpoint?.protocolState).toBe("EXECUTED_SENT");
  });

  it("deletes a legacy long-chat file", () => {
    const dir = makeTmpDir("session-clear-legacy");
    dirs.push(dir);
    process.env.A2G_STATE_DIR = dir;
    writeSession("def456def456", {
      url: "https://gemini.google.com/app/legacy",
      savedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(clearChatPointer("def456def456")).toEqual({ cleared: true, keptGem: false });
    expect(readSession("def456def456")).toBeNull();
  });
});
