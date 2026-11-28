import path from "node:path";
import { getStateDir, readJsonIfExists, writeSecureJson } from "./paths.js";

export type SetupMode = "auto" | "manual";
export type ThinkingLevel = "low" | "medium" | "high";

export const SETUP_MODES: readonly SetupMode[] = ["auto", "manual"];
export const THINKING_LEVELS: readonly ThinkingLevel[] = ["low", "medium", "high"];

export const DEFAULT_GEMINI_MODEL = "Neon";
export const DEFAULT_THINKING_LEVEL: ThinkingLevel = "medium";

/** Shown once, before the first Gemini connection on this machine. */
export const SETUP_CHOICE_PROMPT = [
  "首次在 Gemini 网页版的「关联应用」中通过「+ 自定义」添加连接前，请选择一种配置方式（选一次即可，之后默认沿用）：",
  "",
  "**1. AI 自动化配置（预览版）**",
  "由我在内置浏览器里完成全部设置，你只需在需要登录、验证码或二次确认时操作一次。",
  "优点：几乎不用自己点页面。",
  "缺点：步骤多，整体更慢；若自动设置连续两次无法完成，会改为「手动教学配置」。",
  "",
  "**2. 手动教学配置**",
  "我逐步告诉你打开哪个页面、填写哪几项，由你在浏览器里完成点击。",
  "优点：大约 3 分钟可以完成，过程可控、更稳定。",
  "缺点：需要你按提示操作，不能完全放手。",
  "",
  "请回复「1」或「2」。未说明时，不要自行开始配置。",
].join("\n");

interface StoredUiPrefs {
  setupMode?: SetupMode;
  preferredModel?: string;
  preferredThinking?: ThinkingLevel;
  updatedAt: string;
}

export interface UiPrefsView {
  setupMode: SetupMode | null;
  preferredModel: string;
  preferredThinking: ThinkingLevel;
  setupChoicePrompt: string;
  remembered: {
    setupMode: boolean;
    preferredModel: boolean;
    preferredThinking: boolean;
  };
}

export function prefsFile(): string {
  return path.join(getStateDir(), "prefs.json");
}

function readStored(): StoredUiPrefs | null {
  const raw = readJsonIfExists<StoredUiPrefs>(prefsFile());
  if (!raw || typeof raw !== "object") return null;
  const setupMode = raw.setupMode === "auto" || raw.setupMode === "manual" ? raw.setupMode : undefined;
  const preferredModel =
    typeof raw.preferredModel === "string" && raw.preferredModel.trim() !== ""
      ? raw.preferredModel.trim().slice(0, 80)
      : undefined;
  const preferredThinking = THINKING_LEVELS.includes(raw.preferredThinking as ThinkingLevel)
    ? (raw.preferredThinking as ThinkingLevel)
    : undefined;
  return {
    setupMode,
    preferredModel,
    preferredThinking,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

export function readUiPrefs(): UiPrefsView {
  const stored = readStored();
  const setupMode = stored?.setupMode ?? null;
  const preferredModel = stored?.preferredModel ?? DEFAULT_GEMINI_MODEL;
  const preferredThinking = stored?.preferredThinking ?? DEFAULT_THINKING_LEVEL;
  return {
    setupMode,
    preferredModel,
    preferredThinking,
    setupChoicePrompt: SETUP_CHOICE_PROMPT,
    remembered: {
      setupMode: setupMode !== null,
      preferredModel: stored?.preferredModel !== undefined,
      preferredThinking: stored?.preferredThinking !== undefined,
    },
  };
}

export interface UiPrefsPatch {
  setupMode?: SetupMode;
  preferredModel?: string;
  preferredThinking?: ThinkingLevel;
}

export function mergeUiPrefs(patch: UiPrefsPatch): UiPrefsView {
  if (patch.setupMode !== undefined && !SETUP_MODES.includes(patch.setupMode)) {
    throw new Error(`setup-mode must be one of ${SETUP_MODES.join(", ")}`);
  }
  if (patch.preferredThinking !== undefined && !THINKING_LEVELS.includes(patch.preferredThinking)) {
    throw new Error(`thinking must be one of ${THINKING_LEVELS.join(", ")}`);
  }
  let nextModel: string | undefined;
  if (patch.preferredModel !== undefined) {
    const trimmed = patch.preferredModel.trim();
    if (!trimmed) throw new Error("model must be a non-empty string");
    nextModel = trimmed.slice(0, 80);
  }
  const previous = readStored();
  const setupMode = patch.setupMode ?? previous?.setupMode;
  const preferredModel = nextModel ?? previous?.preferredModel;
  const preferredThinking = patch.preferredThinking ?? previous?.preferredThinking;
  const stored: StoredUiPrefs = {
    updatedAt: new Date().toISOString(),
  };
  if (setupMode) stored.setupMode = setupMode;
  if (preferredModel) stored.preferredModel = preferredModel;
  if (preferredThinking) stored.preferredThinking = preferredThinking;
  writeSecureJson(prefsFile(), stored);
  return readUiPrefs();
}
