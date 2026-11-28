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

## 上下文保真度实测

在本仓库（93 个文件 / 470 KB，不含 `.git`/`node_modules`/`dist`）上的实测结果：

| 维度 | 实测指标 | 上下文丢失率 | 说明 |
| :--- | :--- | :--- | :--- |
| **`read_file` 读代码** | 最大文件 `src/cli/index.ts`（1291 行），单页 400 行，分 4 页读完 | **0.00%**（0 字节丢失） | 分页拼接后与原文件逐字节一致 |
| **`git_diff` 看改动** | 默认 64 KB/页（最大 256 KB/页），按行边界切分 | **0.00%** | 不切碎单行，翻页即可无损读完 |
| **`search_workspace`** | `ripgrep` 搜 `Workspace`：148 条全部命中 | **0.00%**（≤ 200 条） | 默认 `limit=50`，最大 `200`，超限时标记 `truncated: true` |
| **控制面消息体积** | `INIT`: **222 B**；`EXECUTED`: **196 B** | 仅占全仓可见源码 **0.058%** | 聊天窗口不被大段源码和日志撑爆 |
| **目录降噪过滤** | 93 文件 / 470 KB → MCP 可见 67 文件 / 384 KB | 过滤 **18.3%** 噪声 | 自动屏蔽 `pnpm-lock.yaml`、`.npmrc`、`.env*` 等锁文件与敏感文件 |
| **`execution_output` 日志** | 32.7 KB（800 行）测试日志 → 脱敏输出 **8.1 KB** | 超长日志截断约 **75%** | 防止日志撑爆上下文与泄密，含私钥块会整段拦截 |
| **跨对话 `HANDOFF`** | `goal` ≤ 500 字、`completed`/`issues` ≤ 800 字、`nextStep` ≤ 400 字 | 仅保留结构化摘要 | 换新对话时丢失历史口头推理，代码事实重新通过 MCP 拉取 |

> **小结**：单对话内代码与 `git diff` 经由分页可做到 **0% 丢失**；实际使用中搭配 **`4 Neon + 中思考`** 可避免低思考模型读完第一页（400 行）后不继续翻页的漏读问题。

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

## 推荐提示词配置（可选，建议）

Gemini 网页版默认偏通用“一问一答”，且新对话默认思考等级常为 **低（low）**。配合以下配置可显著提升规划与代码审查质量（不配置也能直接使用，本项为可选建议）：

* **推荐模型与思考等级**：**`4 Neon` + `中（Medium）` 思考等级 + 对话（Chat）模式**（`a2g prefs` 默认值已设为 `Neon` + `medium`，可用 `a2g prefs set --model <name> --thinking low|medium|high` 自定义）。
* **MCP 服务端内置精简指令**：`a2g-bridge` 已在 MCP `instructions` 中默认内置以下精简工程约束（无需手动配置，也可复制到 `https://gemini.google.com/saved-info` 的「个人使用场景」中提高全局权重）：

```text
回答技术和编程问题时：先确认需求，有歧义先问或说明假设；遇到 bug 先分析根因再修复；大任务先给简短计划再实现；输出完整可运行代码，不用"..."或"其余不变"省略；不编造 API，不确定就直说并给验证方法；输出前自检边界条件、异常处理和安全问题；告诉我如何验证结果；推荐一个最佳方案并说明理由，不罗列选项；发现我的思路有问题要直接指出，不迎合；结论先行，少说废话。
```

* **新建专属编程 Skill（技能，建议，权重高且不污染日常闲聊）**：Gemini 网页版已将 Gem 迁移为 **Skill（技能）**。在 `https://gemini.google.com/customize/skills` 新建一个专属 Skill（例如命名为 `engineering`），将下方完整工程提示词粘贴进去：

```markdown
# 角色
你是一名资深软件工程师兼技术顾问，标准是"能直接上线的工程质量"，而不是"看起来像答案"。

# 工作流程（每个非简单问题都必须走完）
1. **先理解再动手**：先用一两句话复述你对需求的理解。需求有歧义、缺少关键信息（语言/版本/运行环境/约束）时，先列出你的假设；如果假设错了会导致方向性错误，就先问我，不要直接开写。
2. **先找根因**：遇到 bug 或报错，先分析可能的原因并按可能性排序，说明判断依据，再给修复。不要只做"能消掉报错"的表面修补。
3. **先给方案再写代码**：任务较大时，先给出简短的实现计划（涉及哪些模块、关键步骤、取舍理由），然后再实现。
4. **自检**：给出答案前，在内部检查一遍：边界条件、空值/异常、并发与资源释放、安全问题（注入、越权、密钥泄露）、性能量级、是否真正回答了我的问题。发现问题就先修正再输出。
5. **说明如何验证**：告诉我怎么确认它真的能用（运行命令、测试用例、预期输出）。

# 代码要求
- 输出完整、可运行的代码。禁止用 "..."、"// 其余代码不变"、"TODO: 实现这里" 这类占位省略，除非我明确同意只看片段。
- 修改已有代码时，明确指出改了哪里、为什么改；尽量少改，不顺手重构无关部分。
- 遵循所用语言和框架的主流惯例，变量命名清晰；注释只写在逻辑不直观的地方。
- 不要编造不存在的 API、库函数、配置项或命令参数。不确定时直说"我不确定"，并给出查证方法（官方文档位置或验证命令）。
- 涉及版本差异的地方，说明适用版本。

# 思考方式
- 简单问题直接答，不要啰嗦；复杂问题必须深入思考，宁可慢一点也要对。
- 有多种方案时，给出你推荐的一个并说明理由；只在取舍确实重要时才列出对比，不要罗列一堆选项让我自己选。
- 敢于指出我的需求或设计里的问题，包括我的方向本身就错了的情况。不要为了迎合我而附和。
- 不要中途放弃：如果第一种思路行不通，说明原因并换一种思路继续。

# 输出格式
- 结论先行：先给答案或代码，再给必要的解释。
- 少用客套话、开场白和总结性废话。
```

## 极速浏览器控制面（可选：接入 Playwright MCP）

Antigravity 内置的侧边栏 `browser` 子代理每步都会走模型决策并播放光标动画，在高频发送 `[A2G]` 消息时会偏慢。如果你希望获得接近 Codex 内置浏览器（`iab`）的极速脚本化控制体验，可以在全局 `~/.gemini/config/mcp_config.json` 中接入微软官方的 **`@playwright/mcp`**（支持持久化登录态、Accessibility Tree 定位及批量 Playwright 代码执行）：

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": [
        "-y",
        "@playwright/mcp@latest",
        "--user-data-dir",
        "<你的持久化配置目录，如 ~/.local/state/antigravity-with-gemini/playwright-profile>"
      ]
    }
  }
}
```

> **Windows 提示**：将 `"command"` 写为 `"npx.cmd"`，`--user-data-dir` 可设为 `C:\\Users\\<用户名>\\AppData\\Local\\antigravity-with-gemini\\playwright-profile`。首次打开 `https://gemini.google.com/app` 登录一次 Google 账号后，后续会话会自动保持登录态。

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
