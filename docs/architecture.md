# Architecture

```text
             ┌───────────────────────────┐
             │        Gemini Web         │
             │  Reason / Plan / Review   │
             └──────────┬──────────▲─────┘
                        │          │
               MCP      │          │ Browser Subagent
            Data Plane  │          │ Control Plane (< 1 KB)
                        ▼          │
             ┌─────────────────────┐
             │      A2G Bridge     │
             │  MCP Server (RO)    │
             │  OAuth AS + PRM     │
             │  Pairing Manager    │
             │  Tunnel Manager     │
             │  Admin API (local)  │
             └──────────┬──────────┘
                        │  read-only
                        ▼
             ┌─────────────────────┐
             │   Local Workspace   │
             └──────────▲──────────┘
                        │ edit / shell / git / test
             ┌──────────┴──────────┐
             │ Antigravity Harness │
             └─────────────────────┘
```

## Principles

- **Gemini thinks. Antigravity works.** The bridge never re-implements a coding harness.
- **Browser = control plane**: tiny `[A2G]` state messages (< 1 KB).
- **MCP = data plane**: Gemini Web connects via **关联应用 → `+ 自定义` → 连接到 MCP 服务器** and pulls files/diffs/search results itself.
- **Read-only by design**: no write/exec tools exist on the MCP server at all.
- **Workspace is the security boundary**: one bridge = one workspace = one token audience.

## Components (`src/`)

| Module | Responsibility |
| --- | --- |
| `bridge/` | Express app assembly, loopback-only listener (`127.0.0.1`), port fallback (default `48766`), runtime state, local Admin API |
| `mcp/` | `McpServer` with 10 read-only tools including bounded image reads; stateless Streamable HTTP transport |
| `auth/` | OAuth 2.1 authorization server: RFC 8414 + Protected Resource Metadata, RFC 7591 Dynamic Client Registration (verified with Gemini Web), PKCE S256, refresh rotation, RFC 7009 revocation. Tokens persisted only as SHA-256 hashes |
| `pairing/` | One-time pairing codes: CSPRNG generation, 5-min TTL, attempt limits, per-IP rate limit, single-use |
| `workspace/` | Canonical-path containment (`realpath` of deepest existing ancestor), sensitive-file policy, `.a2gignore`, paginated read/list, bounded image reads, ripgrep search with Node fallback, paginated git status/diff |
| `tunnel/` | `TunnelProvider` abstraction + Cloudflare Quick Tunnel and Named Tunnel implementations |
| `execution/` | JSONL execution records plus sanitized command output (`execution_output`) |
| `media/` | Safe local asset importer (`a2g asset import`) with signature/size/containment checks and active-SVG rejection |
| `session/` | Local conversation pointer (`long-chat` / `gem`) and task checkpoints for crash/timeout recovery |
| `process/` | Daemon spawn/reuse, health probing, graceful shutdown |
| `cli/` | `a2g` CLI; `--json` everywhere for Antigravity Skill automation |
| `config/`, `logger/` | OS-convention state dir (`antigravity-with-gemini`), secret-redacting logger |

## Verified Gemini Web OAuth + MCP Flow

1. User (or Antigravity browser subagent) opens Gemini Web → **关联应用** → **`+ 自定义`** and enters `https://<tunnel>/mcp` (leaving Client ID / Client Secret empty).
2. Gemini hits `/mcp` → receives `401 Unauthorized` with `WWW-Authenticate: resource_metadata=".../.well-known/oauth-protected-resource/mcp"`.
3. Gemini discovers AS metadata, dynamically registers an OAuth client via `/oauth/register` (`client_name: "Google"`), and opens `/oauth/authorize` (the A2G pairing page).
4. Pairing code is verified → `302` redirect with one-time authorization code → Gemini exchanges code + PKCE S256 verifier at `/oauth/token` → receives Bearer access + refresh tokens.
5. Gemini calls `tools/list` and syncs all 10 read-only tools.
