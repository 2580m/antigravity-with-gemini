# Antigravity with Gemini

**English** | [简体中文](README.zh-CN.md)

> Gemini thinks. Antigravity works.

Use **Gemini Web (`gemini.google.com`)** as the high-level planning and code-review brain for **Antigravity** coding sessions, while keeping all code editing, shell execution, git operations, and testing inside your local Antigravity harness.

No API keys, no reverse proxies — uses Gemini Web's native **Connected Apps → `+ Custom` → Connect to MCP Server** with a local **read-only** MCP bridge secured by OAuth 2.1 + one-time pairing codes.

## Quick Start

Requirements: Node.js ≥ 20, git, `cloudflared`.

```bash
corepack pnpm install
corepack pnpm build
corepack pnpm test

# Start the local bridge daemon and open a secure tunnel + pairing code
node bin/a2g.js serve --workspace /path/to/your/project
node bin/a2g.js setup -w /path/to/your/project
```

Then in `https://gemini.google.com`:
1. Open **Connected Apps** → **`+ Custom`** → **Connect to MCP Server**.
2. Paste the `https://.../mcp` URL (leave **Other settings / Client ID & Secret** blank for OAuth 2.1 Dynamic Client Registration).
3. Enter the 8-character one-time pairing code on the authorization page and click **Connect**.

## Recommended Prompt Setup (Optional)

Gemini Web defaults to general Q&A behavior and often starts new chats at **low** thinking level. While optional, pairing **`4 Neon` + `Medium` thinking (Chat mode)** with engineering instructions significantly improves planning and code review quality:

- **Default model/thinking preferences**: `a2g prefs` defaults to `Neon` + `medium` (customizable via `a2g prefs set --model <name> --thinking low|medium|high`).
- **Built-in MCP `instructions`**: `a2g-bridge` automatically sends a concise engineering workflow instruction block alongside its untrusted-workspace warning.
- **Dedicated Gemini Skill (Suggested)**: Gemini Web has replaced Gems with **Skills**. Create a dedicated coding Skill (e.g. `engineering`) at `https://gemini.google.com/customize/skills` with the full engineering prompt (see [README.zh-CN.md](README.zh-CN.md#推荐提示词配置可选建议)) so it applies at high priority without affecting everyday chats.

## Context Fidelity Benchmark

Measured on this repository (93 files / 470 KB excluding `.git`, `node_modules`, and `dist`):

| Dimension | Measured Result | Context Loss | Notes |
| :--- | :--- | :--- | :--- |
| **`read_file`** | Largest file `src/cli/index.ts` (1,291 lines), 400 lines/page, 4 pages | **0.00%** (0 bytes lost) | Byte-for-byte exact reconstruction across pages |
| **`git_diff`** | 64 KB/page default (up to 256 KB/page), line-aligned | **0.00%** | Never splits lines; lossless pagination |
| **`search_workspace`** | `ripgrep` query `"Workspace"`: all 148 matches returned | **0.00%** (≤ 200 matches) | Default `limit=50`, max `200`, flags `truncated: true` above cap |
| **Control-plane overhead** | `INIT`: **222 B**; `EXECUTED`: **196 B** | **0.058%** of visible repo | Keeps chat history clean of raw code and logs |
| **Noise & secret filtering** | 93 files / 470 KB → 67 files / 384 KB exposed | **18.3%** noise filtered | Automatically hides lockfiles, build artifacts, and `.env*`/keys |
| **`execution_output`** | 32.7 KB (800-line) test log → **8.1 KB** sanitized | ~**75%** cap on huge logs | Redacts tokens/paths and blocks private-key material |
| **Cross-chat `HANDOFF`** | Capped structured checkpoint fields (400–800 chars each) | Drops prior chat prose | Replacement chat re-reads ground-truth code via MCP |

## Fast Browser Control Plane (Optional: Playwright MCP)

Antigravity's built-in `browser` subagent runs a visual step-by-step loop, which can feel slow for frequent `[A2G]` control messages. For fast, scriptable browser automation with persistent login state (similar to Codex's `iab`), add Microsoft's official **`@playwright/mcp`** to `~/.gemini/config/mcp_config.json`:

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": [
        "-y",
        "@playwright/mcp@latest",
        "--user-data-dir",
        "<persistent-profile-dir>"
      ]
    }
  }
}
```

> On Windows, use `"command": "npx.cmd"`. Sign in to `https://gemini.google.com/app` once in the persistent profile and subsequent sessions stay authenticated.

## Documentation

- [Architecture](docs/architecture.md)
- [A2G Protocol](docs/protocol.md)
- [Security Model](docs/security.md)
- [Antigravity Skill](skill/SKILL.md)

## License

[MIT](LICENSE)
