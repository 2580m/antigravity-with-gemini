# Antigravity with Gemini

[English](README.md) | **简体中文**

> Gemini 负责思考，Antigravity 负责干活。

## 这是什么

把你已订阅的 **Gemini 网页版（`gemini.google.com`）** 变成 **Antigravity** 编码会话的规划与审查大脑，而代码编辑、终端执行、Git 操作和测试完全保留在本地 Antigravity 手里。

* 不用 API Key，不做逆向代理——直接使用 Gemini 网页版原生的 **关联应用 → `+ 自定义` → 连接到 MCP 服务器**。
* 你的代码仓库永远不会被整体上传——Gemini 通过一条受 OAuth 2.1 + 一次性配对码保护的 **纯只读 MCP** 连接，按需读取它真正需要的那几行代码和真实 `git diff`。

## 工作原理

```text
             ┌───────────────────────────┐
             │        Gemini 网页版      │
             │   推理 / 规划 / 独立审查  │
             └──────────┬──────────▲─────┘
                        │          │
               MCP      │          │ 浏览器控制面
              数据面    │          │ （[A2G] 消息 < 1 KB）
                        ▼          │
             ┌─────────────────────┐
             │      A2G Bridge     │   仅监听 127.0.0.1:48766
             │  10 个只读 MCP 工具 │   OAuth 2.1 (DCR + PKCE S256)
             │  OAuth + 一次性配对 │   Cloudflare Quick / Named Tunnel
             └──────────┬──────────┘
                        │  只读
                        ▼
             ┌─────────────────────┐          ┌─────────────────────┐
             │     本地工作区      │◀─────────│ Antigravity Harness │
             └─────────────────────┘ 编辑/git │  Shell / 测试 / 修复 │
                                              └─────────────────────┘
```

* **控制面**：Antigravity 与 Gemini 网页版之间仅交换极简的 `[A2G]` 状态消息（`INIT → PLAN → EXECUTED → REVIEW → DONE`），绝不粘贴大段代码或日志。
* **数据面（10 个只读 MCP 工具）**：`workspace_info`、`list_directory`、`read_file`、`read_image`、`search_workspace`、`git_status`、`git_diff`、`test_status`、`execution_summary`、`execution_output`。
* **独立审查闭环**：Antigravity 执行完成后先用 `a2g record` 登记执行结果与脱敏测试输出，再发 `EXECUTED`；Gemini 通过 MCP 亲自检查真实 `git_diff` 和 `execution_output` 后决定继续 `PLAN` 还是 `DONE`。

## 快速开始

环境要求：Node.js ≥ 20、git、`cloudflared`。

```bash
corepack pnpm install
corepack pnpm build
corepack pnpm test

# 1. 启动本地 Bridge（Windows 建议常驻窗口或 daemon 运行）
node bin/a2g.js serve --workspace /path/to/your/project

# 2. 在另一个终端建立隧道并生成一次性配对码
node bin/a2g.js setup -w /path/to/your/project
```

3. 打开 `https://gemini.google.com` → **关联应用** → **`+ 自定义`** → **连接到 MCP 服务器**。
4. 填入终端输出的 `https://.../mcp`（**其他设置留空**），点 **下一步**，在弹出的配对页输入 8 位配对码即可同步全部 10 个只读工具。

## 常用命令

```bash
a2g setup -w <workspace>          # 启动/复用 Bridge + 隧道 + 一次性配对码
a2g status -w <workspace>         # 查看当前工作区 Bridge 状态
a2g doctor -w <workspace>         # 自检与修复
a2g pair -w <workspace>           # 刷新一次性配对码
a2g unpair -w <workspace>         # 立即吊销所有 OAuth 令牌
a2g stop -w <workspace>           # 停止 Bridge
a2g session -w <workspace>        # 查看/管理会话与本地 Checkpoint
a2g record -w <workspace> ...     # 记录执行摘要与脱敏命令输出
a2g tunnel status/choose ...      # 管理临时地址或 Cloudflare 固定域名
a2g asset import ...              # 安全导入下载的媒体资源
```

## 安全模型

* **从构造上只读**：服务端不存在写文件、删除、执行命令或提交类工具。
* **工作区隔离**：路径校验基于 `realpath`，拦截 `../`、绝对路径和软链接逃逸。
* **敏感文件默认拒绝**：`.env*`、私钥、`.ssh/`、凭据文件默认不可读（放行 `.env.example`，支持 `.a2gignore` 扩展）。
* **标准 OAuth 2.1**：动态客户端注册 + 强制 PKCE S256 + refresh token 轮换 + SHA-256 哈希落盘。

更多细节见：[架构](docs/architecture.md) · [协作协议](docs/protocol.md) · [安全模型](docs/security.md) · [Antigravity Skill](skill/SKILL.md)

## 致谢与声明

架构灵感源自 `codex-with-chatgpt`，针对 Antigravity 与 Gemini Web 原生自定义 MCP 连接器进行了完整适配与重构。

**非官方社区项目，与 Google 无关联。** 许可证：[MIT](LICENSE)
