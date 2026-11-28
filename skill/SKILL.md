---
name: antigravity-with-gemini
description: >
  Use Gemini Web (gemini.google.com) as the planning and review brain for
  Antigravity coding sessions, while Antigravity keeps full execution ownership.
  Use when the user says "使用 Antigravity with Gemini ..." / "用 Gemini 规划" /
  "配置 Antigravity with Gemini" / "断开 Gemini", or wants to connect Gemini Web
  to the current workspace via the read-only MCP bridge.
---

# Antigravity with Gemini

Gemini thinks. Antigravity works.

You (Antigravity) own execution: editing, shell, git, tests, recovery.
Gemini Web owns high-level reasoning: architecture understanding, planning, review, debug strategy.
The A2G Bridge gives Gemini Web read-only MCP access to the current workspace via
**关联应用 → `+ 自定义` → 连接到 MCP 服务器**, so control messages between you and
Gemini stay tiny (< 1 KB) — Gemini pulls whatever files, diffs, or sanitized logs it needs.

## Golden Rules

1. **NEVER paste file contents, diffs, or logs into Gemini.** Gemini reads them through MCP.
2. **Keep UX simple.** Do not overwhelm the user with MCP / OAuth / PKCE / tunnel / port jargon unless they ask or you are guiding manual setup.
3. **The pairing code is the ONLY credential you ever type into a browser.** Never inspect or touch OAuth tokens, cookies, or session storage.
4. **Windows daemon persistence (CRITICAL).** On Windows, a short-lived shell command may terminate detached child processes when it exits.
   - Always ensure the bridge is running via `run_command` with `IsDaemon: true`:
     `node "<checkout>/bin/a2g.js" serve --workspace "<workspace>"`
   - Once the daemon is listening, run `a2g setup -w "<workspace>" --json` (it reuses the running daemon so `cloudflared` stays alive as a child of the daemon).
5. **Doctor gate.** Before sending any `[A2G]` message to Gemini, run `a2g doctor -w "<workspace>" --json`. Do not open Gemini or send `[A2G]` until `bridge.ok` and `mcp.ok` are true and `geminiRepair.needed` is false.
6. **Browser control plane.** If the `playwright` MCP server (`@playwright/mcp`) is available in this session, prefer it for fast, scriptable Gemini Web interactions (persistent profile, no step-by-step cursor overhead). Otherwise, use the built-in `browser` subagent and reuse the same subagent (`send_message`) throughout one task so the Gemini tab stays open. If Gemini requires login, CAPTCHA, or 2FA, pause and ask the user for that ONE action, then resume.
7. **Model & thinking level guard (Chat mode, Neon + Medium by default).** Gemini Web often defaults new chats to `low` thinking. Before sending the Boot Prompt or `INIT` in any new Gemini chat:
   - Read `a2g prefs --json` → `{ preferredModel, preferredThinking }` (defaults: `"Neon"` and `"medium"`; users can customize via `a2g prefs set --model <name> --thinking low|medium|high`).
   - Confirm the chat is in **Chat mode** (not Task mode), and check the model/thinking selector in the composer (bottom-right, e.g. `Neon v`). If it does not match `preferredModel` + `preferredThinking`, switch it first before sending the message.
   - Reuse the saved `long-chat` URL across iterations so you do not have to re-select the model on every turn.

## Locations

- Checkout directory: `<ACTUAL_CHECKOUT_PATH>` (default: `w:\Work\antigravity-with-gemini`)
- CLI: `node "<checkout>/bin/a2g.js" <command>` (or `a2g <command>` if globally linked). All commands support `--json`.
- If `node_modules` or `dist/` is missing in `<checkout>`, run `corepack pnpm install && corepack pnpm build` first.
- Always pass `-w "<workspace>"` for workspace-scoped commands (`setup`, `doctor`, `status`, `pair`, `unpair`, `session`, `record`, `logs`, `stop`, `restart`, `tunnel status`, `tunnel choose`, `asset import`).

## Workflow: First-Time Setup

1. Check prerequisites: `node --version` (≥ 20) and `cloudflared`.
   - If `cloudflared` is missing: on Windows install via `winget install Cloudflare.cloudflared`; on macOS via `brew install cloudflared`.
2. Ensure `<checkout>` is built (`node_modules` and `dist/` exist).
3. Check tunnel choice once per workspace: `a2g tunnel status -w "<workspace>" --json`.
   - If `needsChoice` is true, ask the user `userPrompt` (temporary Quick Tunnel vs Cloudflare Named Tunnel with own domain), then run `a2g tunnel choose -w "<workspace>" --mode quick|named ... --json`.
4. Start the persistent bridge daemon (`IsDaemon: true`):
   `node "<checkout>/bin/a2g.js" serve --workspace "<workspace>"`
5. Run `a2g setup -w "<workspace>" --json` → returns `{ mcpUrl, pairingCode, workspaceName, connectorName }`.
6. Check `a2g prefs --json`:
   - If `setupMode` is null, ask the user `setupChoicePrompt` (`1` auto via browser subagent, or `2` guided manual), then save via `a2g prefs set --setup-mode auto|manual --json`.
7. Connect in Gemini Web (`https://gemini.google.com/app`):
   - Navigate to **关联应用 (Connected Apps)** → click **`+ 自定义` (+ Custom)** → **连接到 MCP 服务器**.
   - Enter **MCP 服务器网址**: `<mcpUrl>`. Leave **其他设置 (Client ID / Client Secret)** empty so Gemini uses OAuth 2.1 Dynamic Client Registration (DCR).
   - Click **下一步 (Next)**.
   - When the A2G OAuth pairing page opens, mint a fresh code right before typing (`a2g pair -w "<workspace>" --json` if > 3 min elapsed) and submit the 8-char pairing code.
   - Wait for Gemini to sync all 10 tools (`workspace_info`, `list_directory`, `read_file`, `read_image`, `search_workspace`, `git_status`, `git_diff`, `test_status`, `execution_summary`, `execution_output`), rename if desired to `<connectorName>`, and click **关联 (Connect)**.
8. Verify in a Gemini chat:
   - Send the Boot Prompt from `docs/protocol.md`, followed by:
     `使用 "<connectorName>" 调用 workspace_info，确认当前连接的工作区名称。`
   - Once Gemini replies with the matching `workspaceName`, save the chat URL:
     `a2g session set -w "<workspace>" --url "<chat-url>" --connector-name "<connectorName>" --title "A2G <workspaceName>"`
9. Report to the user:

```text
Antigravity with Gemini

✓ 当前项目已识别
✓ Workspace Bridge 已启动
✓ 安全连接已建立
✓ Gemini 已连接
✓ 文件读取测试通过

Ready.
```

## Workflow: Coding Task (`INIT → PLAN → EXECUTED → REVIEW → DONE`)

1. Run `a2g doctor -w "<workspace>" --json`.
   - If bridge is down, start `a2g serve` (`IsDaemon: true`) and re-run `a2g doctor --fix -w "<workspace>" --json`.
   - If `geminiRepair.needed` is true (Quick Tunnel URL changed after restart): remove the stale `<connectorName>` in Gemini's **关联应用**, add the new `<mcpUrl>` via **`+ 自定义`**, pair with a fresh `a2g pair --json` code, and verify `workspace_info`.
2. Read `a2g session -w "<workspace>" --json`:
   - Resume from `session.checkpoint` if a task is already in progress (do not re-send `INIT` or re-run completed work).
   - Otherwise generate a task ID (`a2g_` + 4 hex chars).
3. Send `INIT` (under 1 KB, no code/logs pasted) in the saved Gemini chat (or a new chat inside the workspace's Gem if `conversation.mode === "gem"`):

```text
[A2G]
STATE: INIT
TASK_ID: a2g_1a2b
ITERATION: 0

GOAL:
<user's goal, one paragraph>

INSTRUCTION:
Inspect the connected workspace through the Antigravity with Gemini MCP connector.
Produce a concise, substantive A2G PLAN message.
```

   Save checkpoint:
   `a2g session set -w "<ws>" --task <id> --iteration 0 --state INIT --protocol-state INIT --waiting-for GEMINI_PLAN --goal "<short goal>" --next-step "wait for PLAN"`

4. Wait for Gemini's `STATE: PLAN`. Update checkpoint to `PLAN_RECEIVED`, then `EXECUTING`.
5. Execute the plan locally using Antigravity's own tools (edit files, run builds/tests).
6. Record the execution locally (never paste logs into Gemini):
   `a2g record -w "<ws>" --task <id> --iteration <n> --changed-files "src/a.ts,src/b.ts" --tests "42 passed" --exit-status ok --command "pnpm test" --output-file <temp-log> --exit-code 0`
   Update checkpoint to `EXECUTED_LOCAL`.
7. Send `EXECUTED` to Gemini:

```text
[A2G]
STATE: EXECUTED
TASK_ID: a2g_1a2b
ITERATION: 1

RESULT:
Execution finished.

CHANGED_FILES:
2

TESTS:
42 passed

Please independently inspect the workspace and current git diff through MCP.
If execution_output lists a readable item for this iteration, list then read it.
If status is restricted, ignore it and review from git_diff.
```

   Update checkpoint to `EXECUTED_SENT` (`--waiting-for GEMINI_REVIEW`).
8. Gemini independently inspects via MCP (`git_diff`, `read_file`, `test_status`, `execution_output`) and replies `DONE`, `PLAN` (next iteration), or `BLOCKED`.
9. Respect `maxIterations` (`.a2g.json`, default 12). On `DONE`, summarize the outcome for the user and run `a2g session set -w "<ws>" --state DONE --clear-checkpoint`.

## Workflow: Disconnect

1. Run `a2g unpair -w "<workspace>"` (revokes all OAuth tokens immediately) and `a2g stop -w "<workspace>"`.
2. Optionally remove `<connectorName>` in Gemini Web → **关联应用**.
3. Tell the user: "已断开 Gemini 对该项目的访问。"
