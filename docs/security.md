# Security Model

## Trust Boundaries

1. **Workspace root** is the authorization boundary. One bridge serves exactly one workspace; every token is bound to `workspace_id`; a token for project A returns `403` on project B's bridge.
2. **Workspace content is untrusted.** READMEs, comments, and diffs may contain prompt injection. Every MCP tool description carries an explicit untrusted-data warning, and no write/exec tools exist.
3. **The model never sees long-lived credentials.** Only the one-time pairing code ever appears in the browser UI. Access/refresh tokens are exchanged directly between Google's OAuth client and the local bridge.

## Threat Mitigations

| Threat | Mitigation |
| --- | --- |
| Public MCP URL leaks | Every `/mcp` request requires a valid Bearer token (`401` without, `403` wrong workspace) |
| Pairing code brute force | 8-char CSPRNG code (~40 bits), 5 attempts max, per-IP rate limit (10/min), 5-min TTL, single-use |
| Code interception | Mandatory PKCE S256 (`plain` rejected); one-time 5-min authorization codes bound to client + redirect URI |
| Token theft | High-entropy opaque tokens stored only as SHA-256 hashes; 1 h access tokens; rotating 30 d refresh tokens; `a2g unpair` revokes all immediately |
| Path traversal / symlink escape | `realpath` canonicalization of deepest existing ancestor + containment check (case-insensitive on Windows/macOS) |
| Sensitive files | Deny-by-default patterns (`.env*`, keys, `.ssh/`, cloud creds, keychains, `.a2g-secrets*`); `.env.example` allowed; `.a2gignore` extends rules |
| Tunnel / Admin API exposure | Bridge binds `127.0.0.1` only; `/admin/*` requires loopback + random `adminToken` + rejects proxy headers (`cf-connecting-ip`, `x-forwarded-for`), returning `404` otherwise |
| Log leakage | Logger redacts `a2g_*` tokens, Bearer headers, token parameters, and pairing-code shapes |
| Command output leakage | Local sanitizer redacts tokens/paths, caps size, and withholds private-key blocks entirely |

## What Gemini Can Never Do

Write files, delete files, run shell commands, commit to git, or install packages — those tools do not exist on the server.
