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

## Documentation

- [Architecture](docs/architecture.md)
- [A2G Protocol](docs/protocol.md)
- [Security Model](docs/security.md)
- [Antigravity Skill](skill/SKILL.md)

## License

[MIT](LICENSE)
