<div align="center">

# Antigravity with Gemini

_✨ Gemini thinks. Antigravity works. ✨_

Turn your **Gemini Web (`gemini.google.com`)** subscription into the planning and independent review brain for **Antigravity** coding sessions.<br>
Read-Only MCP · OAuth 2.1 (DCR + PKCE) · Cloudflare Tunnel · Antigravity Skill

<p>
  <a href="https://github.com/2580m/antigravity-with-gemini/releases"><img alt="Version" src="https://img.shields.io/badge/version-0.1.0-287fb8?style=flat-square"></a>
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-StreamableHTTP-7658c7?style=flat-square">
  <img alt="OAuth" src="https://img.shields.io/badge/OAuth-2.1%20%2B%20PKCE-059669?style=flat-square">
  <img alt="Tests" src="https://img.shields.io/badge/tests-191%20passed-10b981?style=flat-square">
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/github/license/2580m/antigravity-with-gemini?style=flat-square"></a>
  <a href="https://github.com/2580m/antigravity-with-gemini/stargazers"><img alt="GitHub Stars" src="https://img.shields.io/github/stars/2580m/antigravity-with-gemini?style=flat-square"></a>
</p>

**[Quick Start](#-quick-start)** · **[Capabilities](#-core-capabilities)** · **[Configuration](#️-configuration--optimization)** · **[CLI Commands](#-command-reference)** · **[简体中文](README.md)**<br>
[Architecture](docs/architecture.md) · [A2G Protocol](docs/protocol.md) · [Security Model](docs/security.md) · [Issues](https://github.com/2580m/antigravity-with-gemini/issues)

<sub>Windows x64 · macOS · Linux</sub>

</div>

<br>

> [!NOTE]
> **No API keys, no reverse-proxy extensions, no cookie scraping.**  
> Connects directly to Gemini Web's native **Connected Apps → `+ Custom` → Connect to MCP Server** over an OAuth 2.1 + one-time pairing code protected **read-only MCP bridge**.

---

## 📖 Core Capabilities

| Area | Capability |
| --- | --- |
| **Native MCP Connector** | Stateless Streamable HTTP `/mcp` server with full OAuth 2.1 (RFC 8414 discovery, RFC 7591 Dynamic Client Registration, PKCE S256, refresh token rotation, and revocation) |
| **10 Read-Only Tools** | `workspace_info`, `list_directory`, `read_file`, `read_image`, `search_workspace` (ripgrep-first), `git_status`, `git_diff`, `test_status`, `execution_summary`, `execution_output` |
| **Read-Only by Construction** | Zero write, delete, shell, or git-commit tools exist on the server; canonical `realpath` containment blocks `../` and symlink escapes; denies `.env*`, keys, `.ssh/`, and credentials by default |
| **Independent Review Loop** | Antigravity records execution metadata and sanitized test logs via `a2g record`; Gemini independently verifies real `git_diff` and `execution_output` before returning `DONE` |
| **Dual Tunnel Modes** | Zero-config Cloudflare Quick Tunnel (temporary URL) or Cloudflare Named Tunnel (stable custom domain such as `a2g.example.com`) |

---

## 🔗 Runtime Architecture

<p align="center">
  <img src="./assets/readme/runtime-map.svg" width="100%" alt="Runtime data and control planes between Gemini Web, A2G Bridge, Local Workspace, and Antigravity Harness" />
</p>

---

## 📊 Context Fidelity Benchmark

Measured on this repository (93 files / 470 KB excluding `.git`, `node_modules`, and `dist`):

| Dimension | Measured Result | Context Loss | Notes |
|:---:|:---|:---:|:---|
| **`read_file`** | Largest file `src/cli/index.ts` (1,291 lines), 400 lines/page, 4 pages | **0.00%** (0 bytes lost) | Byte-for-byte exact reconstruction across pages |
| **`git_diff`** | 64 KB/page default (up to 256 KB/page), line-aligned | **0.00%** | Never splits lines; lossless pagination |
| **`search_workspace`** | `ripgrep` query `"Workspace"`: all 148 matches returned | **0.00%** (≤ 200 matches) | Default `limit=50`, max `200`, flags `truncated: true` above cap |
| **Control-plane overhead** | `INIT`: **222 B**; `EXECUTED`: **196 B** | **0.058%** of visible repo | Keeps chat history clean of raw code and logs |
| **Noise & secret filtering** | 93 files / 470 KB → 67 files / 384 KB exposed | **18.3%** noise filtered | Automatically hides lockfiles, build artifacts, and `.env*`/keys |
| **`execution_output`** | 32.7 KB (800-line) test log → **8.1 KB** sanitized | ~**75%** cap on huge logs | Redacts tokens/paths and blocks private-key material |
| **Cross-chat `HANDOFF`** | Capped structured checkpoint fields (400–800 chars each) | Drops prior chat prose | Replacement chat re-reads ground-truth code via MCP |

---

## 💿 Quick Start

Prerequisites: **Node.js ≥ 20**, **git**, **`cloudflared`**.

```bash
git clone https://github.com/2580m/antigravity-with-gemini.git
cd antigravity-with-gemini
corepack pnpm install
corepack pnpm build
corepack pnpm test

# 1. Start the local loopback bridge daemon (127.0.0.1:48766)
node bin/a2g.js serve --workspace /path/to/your/project

# 2. Open the public tunnel and mint a one-time pairing code
node bin/a2g.js setup -w /path/to/your/project
```

Then in [`https://gemini.google.com/app`](https://gemini.google.com/app):
1. Open **Connected Apps** → **`+ Custom`** → **Connect to MCP Server**.
2. Enter the `https://.../mcp` URL (leave **Other settings / Client ID & Secret** empty).
3. Enter the 8-character pairing code on the authorization page and click **Connect**.

---

## ⚙️ Configuration & Optimization

- **Model & Thinking Defaults**: `a2g prefs` defaults to `4 Neon` + `medium` thinking level in Chat mode (`a2g prefs set --model <name> --thinking low|medium|high`).
- **Dedicated Gemini Skill (Suggested)**: Create an `engineering` Skill at [`https://gemini.google.com/customize/skills`](https://gemini.google.com/customize/skills) using the engineering prompt in [README.md](README.md#1-推荐模型与提示词配置可选建议).
- **Fast Browser Control Plane (Optional)**: Add `@playwright/mcp@latest` to `~/.gemini/config/mcp_config.json` with `--user-data-dir` for instant, script-driven browser automation.

---

## 🎉 Command Reference

| Command | Scope | Description |
|:---|:---:|:---|
| `a2g serve --workspace <path>` | Workspace | Run the local loopback bridge in the foreground (`127.0.0.1:48766`) |
| `a2g setup -w <path>` | Workspace | Start/reuse bridge + tunnel + mint one-time pairing code |
| `a2g status / doctor -w <path>` | Workspace | Inspect or auto-repair local bridge, MCP auth, and tunnel health |
| `a2g pair / unpair -w <path>` | Workspace | Mint a fresh pairing code or immediately revoke all OAuth tokens |
| `a2g session -w <path>` | Workspace | View or update the saved Gemini chat URL and task checkpoint |
| `a2g record -w <path> ...` | Workspace | Record iteration metadata and sanitized command output for MCP review |
| `a2g tunnel status / choose` | Workspace | Inspect or switch between Quick Tunnel and Cloudflare Named Tunnel |
| `a2g prefs [set]` | Machine | Configure setup mode (`auto`/`manual`), preferred model, and thinking level |
| `a2g asset import -w <path> ...` | Workspace | Safely import downloaded media with signature/size/active-SVG checks |

---

## 🤝 Acknowledgements & Disclaimer

Inspired by [codex-with-chatgpt](https://github.com/XiaoDuoYa/codex-with-chatgpt), redesigned for **Google Antigravity** and **Gemini Web**.

> [!CAUTION]
> Independent community project, not affiliated with or endorsed by Google. Provided "AS IS" under the [MIT License](LICENSE).
