import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_THINKING_LEVEL,
  mergeUiPrefs,
  prefsFile,
  readUiPrefs,
  SETUP_CHOICE_PROMPT,
} from "../src/config/ui-prefs.js";
import { cleanup, isolateStateDir } from "./helpers.js";

describe("ui prefs", () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs) cleanup(dir);
    dirs.length = 0;
    delete process.env.A2G_STATE_DIR;
  });

  it("starts with default Neon + medium thinking and is not bound to a workspace", () => {
    dirs.push(isolateStateDir());
    const prefs = readUiPrefs();
    expect(prefs.setupMode).toBeNull();
    expect(prefs.preferredModel).toBe(DEFAULT_GEMINI_MODEL);
    expect(prefs.preferredThinking).toBe(DEFAULT_THINKING_LEVEL);
    expect(prefs.remembered).toEqual({
      setupMode: false,
      preferredModel: false,
      preferredThinking: false,
    });
    expect(prefs.setupChoicePrompt).toBe(SETUP_CHOICE_PROMPT);
    expect(prefs.setupChoicePrompt).toContain("Gemini");
    expect(prefs.setupChoicePrompt).toContain("+ 自定义");
    expect(prefs.setupChoicePrompt).toContain("AI 自动化配置（预览版）");
    expect(prefs.setupChoicePrompt).toContain("手动教学配置");
    expect(prefs.setupChoicePrompt).toContain("请回复「1」或「2」");
  });

  it("saves and updates setup choice, preferred model, and thinking level independently", () => {
    dirs.push(isolateStateDir());
    const next = mergeUiPrefs({ setupMode: "manual" });
    expect(next.setupMode).toBe("manual");
    expect(next.preferredModel).toBe("Neon");
    expect(next.preferredThinking).toBe("medium");
    expect(next.remembered).toEqual({
      setupMode: true,
      preferredModel: false,
      preferredThinking: false,
    });

    const customized = mergeUiPrefs({ preferredModel: "Gemini 4 Pro", preferredThinking: "high" });
    expect(customized.setupMode).toBe("manual");
    expect(customized.preferredModel).toBe("Gemini 4 Pro");
    expect(customized.preferredThinking).toBe("high");
    expect(customized.remembered).toEqual({
      setupMode: true,
      preferredModel: true,
      preferredThinking: true,
    });

    const auto = mergeUiPrefs({ setupMode: "auto" });
    expect(auto.setupMode).toBe("auto");
    expect(auto.preferredModel).toBe("Gemini 4 Pro");
    expect(auto.preferredThinking).toBe("high");
    expect(Object.keys(JSON.parse(fs.readFileSync(prefsFile(), "utf8")))).toEqual([
      "updatedAt",
      "setupMode",
      "preferredModel",
      "preferredThinking",
    ]);
  });

  it("rejects unknown setup modes, invalid thinking levels, and empty model names", () => {
    dirs.push(isolateStateDir());
    expect(() => mergeUiPrefs({ setupMode: "browser" as "auto" })).toThrow(/setup-mode/);
    expect(() => mergeUiPrefs({ preferredThinking: "ultra" as "medium" })).toThrow(/thinking/);
    expect(() => mergeUiPrefs({ preferredModel: "   " })).toThrow(/model/);
    expect(readUiPrefs().setupMode).toBeNull();
    expect(readUiPrefs().preferredModel).toBe("Neon");
    expect(readUiPrefs().preferredThinking).toBe("medium");
  });

  it("ignores invalid saved values and falls back to defaults", () => {
    dirs.push(isolateStateDir());
    fs.mkdirSync(path.dirname(prefsFile()), { recursive: true });
    fs.writeFileSync(
      prefsFile(),
      JSON.stringify({
        setupMode: "browser",
        preferredModel: "",
        preferredThinking: "ultra",
        updatedAt: "2026-01-01T00:00:00.000Z",
      }),
      { mode: 0o600 }
    );
    const prefs = readUiPrefs();
    expect(prefs.remembered).toEqual({
      setupMode: false,
      preferredModel: false,
      preferredThinking: false,
    });
    expect(prefs.setupMode).toBeNull();
    expect(prefs.preferredModel).toBe("Neon");
    expect(prefs.preferredThinking).toBe("medium");
  });
});
