<div align="center">

# Antigravity with Gemini

_✨ Gemini 负责思考，Antigravity 负责干活 ✨_

把已订阅的 **Gemini 网页版** 变成 **Antigravity** 编码会话的规划与独立审查大脑。<br>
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

**[快速开始](#-快速开始)** · **[核心能力](#-核心能力)** · **[提示词与加速配置](#️-配置与进阶优化)** · **[指令参考](#-指令表)** · **[English](README.en.md)**<br>
[架构设计](docs/architecture.md) · [A2G 协议](docs/protocol.md) · [安全威胁模型](docs/security.md) · [问题反馈](https://github.com/2580m/antigravity-with-gemini/issues)

<sub>Windows x64 · macOS · Linux</sub>

</div>

<br>

> [!NOTE]
> **不用 API Key、不装浏览器逆向插件、不碰 Google Cookie。**  
> 本项目直接对接 Gemini 网页版原生的 **「关联应用 → `+ 自定义` → 连接到 MCP 服务器」**，通过受 OAuth 2.1 与一次性配对码保护的**纯只读 MCP 通道**，让云端 Gemini 按需读取你本地工作区真正需要的那几行代码与真实 `git diff`。

---

## 📖 核心能力

| 场景 | 能力 |
| --- | --- |
| **原生 MCP 接入** | 无状态 Streamable HTTP `/mcp` 端点，完整实现 OAuth 2.1（RFC 8414 发现、RFC 7591 动态客户端注册、PKCE S256、Refresh Token 轮换与吊销） |
| **10 个只读工具** | `workspace_info`、`list_directory`、`read_file`、`read_image`、`search_workspace`（优先 ripgrep）、`git_status`、`git_diff`、`test_status`、`execution_summary`、`execution_output` |
| **构造级只读安全** | 服务端不存在任何写文件、删文件或执行命令工具；`realpath` 规范化拦截 `../` 与软链接逃逸；默认屏蔽 `.env*`、私钥、SSH、凭据文件 |
| **独立审查闭环** | 本地执行后通过 `a2g record` 记录改动与脱敏测试输出；Gemini 亲自核查真实 `git_diff` 与 `execution_output`，绝不轻信口头汇报 |
| **双模式公网隧道** | 开箱支持 Cloudflare Quick Tunnel（免注册临时地址）与 Named Tunnel（自定义固定域名，如 `a2g.example.com`，重启免重配） |

---

## 🔗 运行链路

<p align="center">
  <img src="./assets/readme/runtime-map.svg" width="100%" alt="Gemini Web 与本地 A2G Bridge、本地代码工作区及 Antigravity Harness 的控制面与数据面运行链路" />
</p>

**控制面**（极简 `[A2G]` 状态消息 `< 1 KB`）与**数据面**（只读 MCP 按需分页拉取）严格解耦：聊天窗口永远不会被大段源码和日志撑爆，每个工作区拥有独立的令牌受众与安全边界。

---

## 📊 上下文保真度实测

在本仓库（93 个文件 / 470 KB，不含 `.git`、`node_modules`、`dist`）上的基准实测结果：

| 维度 | 实测指标 | 上下文丢失率 | 说明 |
|:---:|:---|:---:|:---|
| **`read_file` 读代码** | 最大文件 `src/cli/index.ts`（1291 行），单页 400 行，分 4 页读完 | **0.00%**（0 字节丢失） | 跨页拼接后与原文件逐字节完全一致 |
| **`git_diff` 看改动** | 默认 64 KB/页（最大 256 KB/页），按行边界切分 | **0.00%** | 不切碎单行，翻页即可无损读完 |
| **`search_workspace`** | `ripgrep` 搜 `Workspace`：148 条全部命中 | **0.00%**（≤ 200 条） | 默认 `limit=50`，最大 `200`，超限标记 `truncated: true` |
| **控制面消息体积** | `INIT`: **222 B**；`EXECUTED`: **196 B** | 仅占全仓可见源码 **0.058%** | 对话上下文干净，不粘贴源码与原始日志 |
| **目录降噪过滤** | 93 文件 / 470 KB → MCP 可见 67 文件 / 384 KB | 过滤 **18.3%** 噪声 | 自动隐藏 `pnpm-lock.yaml`、`.npmrc`、`.env*` 等锁文件与敏感文件 |
| **`execution_output`** | 32.7 KB（800 行）测试日志 → 脱敏输出 **8.1 KB** | 超长日志截断约 **75%** | 自动脱敏 Token/路径，含私钥块时整段拦截 |
| **跨对话 `HANDOFF`** | `goal` ≤ 500 字、`completed`/`issues` ≤ 800 字、`nextStep` ≤ 400 字 | 仅保留结构化进度摘要 | 换新对话时代码事实重新由 MCP 实时拉取 |

---

## 💿 快速开始

环境要求：**Node.js ≥ 20**、**git**、**`cloudflared`**（macOS: `brew install cloudflared`；Windows: `winget install Cloudflare.cloudflared`）。

<details open>
<summary><b>方式一：一段话全自动安装（直接发给 Antigravity）</b></summary>

把下面这段话直接复制给你的 Antigravity：

```text
请帮我完整安装并配置 Antigravity with Gemini：
1. 检查 git、Node.js >= 20 和 cloudflared（缺什么就自动安装）。
2. 把 https://github.com/2580m/antigravity-with-gemini 克隆到本地，执行 corepack pnpm install && corepack pnpm build。
3. 把仓库里的 skill/SKILL.md 安装到 ~/.gemini/config/skills/antigravity-with-gemini/SKILL.md，并将 <ACTUAL_CHECKOUT_PATH> 替换为实际克隆路径。
4. 启动常驻 a2g serve 守护进程并运行 a2g setup，引导我在 Gemini 网页版「关联应用 -> + 自定义」完成首次配对和 workspace_info 验证。
```

</details>

<details>
<summary><b>方式二：命令行手动安装与启动</b></summary>

```bash
git clone https://github.com/2580m/antigravity-with-gemini.git
cd antigravity-with-gemini
corepack pnpm install
corepack pnpm build
corepack pnpm test

# 1. 启动本地常驻 Bridge（监听 127.0.0.1:48766）
node bin/a2g.js serve --workspace /path/to/your/project

# 2. 建立公网隧道并生成 8 位一次性配对码
node bin/a2g.js setup -w /path/to/your/project
```

随后打开 [`https://gemini.google.com/app`](https://gemini.google.com/app)：
1. 进入 **关联应用** → 点击右上角 **`+ 自定义`** → **连接到 MCP 服务器**。
2. 填入终端输出的 `https://.../mcp`（**其他设置留空**，自动走 OAuth 2.1 动态客户端注册）。
3. 点击 **下一步**，在弹出的授权页输入 8 位一次性配对码并点击 **Connect → 关联**。

</details>

<details>
<summary><b>可选：绑定 Cloudflare 固定域名（重启免重配连接器）</b></summary>

默认临时地址（Quick Tunnel）在电脑或 Bridge 重启后会变化。如果你拥有已托管在 Cloudflare 的域名（如 `example.com`）：

```bash
# 1. 登录 Cloudflare 并授权对应域名（若已有其他域名的 cert.pem 请先备份移走）
cloudflared tunnel login

# 2. 为当前工作区绑定固定域名（例如 a2g.example.com）
node bin/a2g.js tunnel choose -w /path/to/your/project --mode named --zone example.com --hostname a2g.example.com
```

配置完成后，`https://a2g.example.com/mcp` 将永久固定，重启 Bridge 后自动恢复连接。

</details>

---

## ⚙️ 配置与进阶优化

### 1. 推荐模型与提示词配置（可选，建议）

Gemini 网页版新对话默认思考等级常为 **低（low）**，且偏通用问答。建议搭配 **`4 Neon` + `中（Medium）` 思考等级（对话模式）** 与以下工程化提示词使用：

* **MCP 服务端内置精简指令**：`a2g-bridge` 已在 MCP `instructions` 中默认内置以下精简工程约束（也可复制到 [`https://gemini.google.com/saved-info`](https://gemini.google.com/saved-info) 提高全局权重）：

```text
回答技术和编程问题时：先确认需求，有歧义先问或说明假设；遇到 bug 先分析根因再修复；大任务先给简短计划再实现；输出完整可运行代码，不用"..."或"其余不变"省略；不编造 API，不确定就直说并给验证方法；输出前自检边界条件、异常处理和安全问题；告诉我如何验证结果；推荐一个最佳方案并说明理由，不罗列选项；发现我的思路有问题要直接指出，不迎合；结论先行，少说废话。
```

<details>
<summary><b>点击展开：新建 Gemini 专属编程 Skill（<code>engineering</code>）完整提示词与触发描述</b></summary>

前往 [`https://gemini.google.com/customize/skills`](https://gemini.google.com/customize/skills) 新建一个名为 **`engineering`** 的技能（Gemini 已将旧版 Gem 迁移为 Skill）：

**技能描述（Description，决定自动触发命中率）：**
```text
资深软件工程师与技术顾问工作流。当用户进行编程、写代码、排查 Bug、分析报错、架构设计、技术选型、代码审查（Code Review）、性能优化，或使用 Antigravity with Gemini MCP 连接本地代码仓库时自动触发。
```

**技能指令（Instructions）：**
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

</details>

### 2. 极速浏览器控制面（可选：接入 Playwright MCP）

<details>
<summary><b>点击展开：接入 <code>@playwright/mcp</code> 实现零动画脚本级控制</b></summary>

Antigravity 内置侧边栏 `browser` 子代理每步都会走视觉/快照循环并播放光标动画。若希望获得类似 Codex `iab` 的脚本级极速控制，可在 `~/.gemini/config/mcp_config.json` 中添加微软官方的 **`@playwright/mcp`**：

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": [
        "-y",
        "@playwright/mcp@latest",
        "--user-data-dir",
        "~/.local/state/antigravity-with-gemini/playwright-profile"
      ]
    }
  }
}
```

> **Windows 提示**：将 `"command"` 写为 `"npx.cmd"`，`--user-data-dir` 可设为 `C:\\Users\\<用户名>\\AppData\\Local\\antigravity-with-gemini\\playwright-profile`。首次登录一次 Google 账号后即可持久保持登录态。

</details>

### 3. 工作区配置文件

| 文件 | 必填 | 默认值 | 说明 |
|:---:|:---:|:---:|:---|
| `.a2g.json` | 否 | `{ "maxIterations": 12 }` | 自定义工作区显示名称 `name` 与最大协作轮次 `maxIterations` |
| `.a2gignore` | 否 | 内置敏感文件策略 | 按 gitignore 语法追加自定义禁止读取路径（见 [`examples/a2gignore.example`](examples/a2gignore.example)） |

---

## 🎉 指令表

所有命令均支持 `--json` 输出供 Antigravity Skill 解析：

| 指令 | 作用域 | 说明 |
|:---|:---:|:---|
| `a2g serve --workspace <path>` | 工作区 | 前台运行本地回环 Bridge 守护进程（`127.0.0.1:48766`） |
| `a2g setup -w <path>` | 工作区 | 启动/复用 Bridge + 建立公网连接 + 生成一次性配对码 |
| `a2g status -w <path>` | 工作区 | 查看当前工作区 Bridge、隧道与活跃令牌状态 |
| `a2g doctor -w <path>` | 工作区 | 自检本地回环、MCP 鉴权与公网隧道健康度并自动修复 |
| `a2g pair -w <path>` | 工作区 | 刷新 8 位一次性配对码（5 分钟有效、单次即毁） |
| `a2g unpair -w <path>` | 工作区 | 立即吊销当前工作区的所有 OAuth 访问与刷新令牌 |
| `a2g session -w <path>` | 工作区 | 查看或更新已绑定的 Gemini 对话 URL 与本地断点 Checkpoint |
| `a2g record -w <path> ...` | 工作区 | 记录单轮执行摘要与经本地脱敏器审查的命令输出 |
| `a2g tunnel status / choose` | 工作区 | 查看或切换临时地址（`quick`）与 Cloudflare 固定域名（`named`） |
| `a2g prefs [set]` | 本机全局 | 查看或设置配置方式（`auto`/`manual`）、默认模型（`Neon`）与思考等级（`medium`） |
| `a2g asset import -w <path> ...` | 工作区 | 校验魔数、大小与路径边界后安全导入下载的媒体文件（拒绝活动 SVG 与覆盖） |
| `a2g logs / stop / restart` | 工作区 | 查看脱敏日志、停止或重启当前工作区 Bridge |

---

## 📚 接入与文档

| 入口 | 文档 |
| --- | --- |
| 系统架构与模块职责 | [`docs/architecture.md`](docs/architecture.md) |
| `[A2G]` 状态机与控制面协议 | [`docs/protocol.md`](docs/protocol.md) |
| 威胁模型与安全边界 | [`docs/security.md`](docs/security.md) |
| Antigravity 编排技能 | [`skill/SKILL.md`](skill/SKILL.md) |

---

## 🤝 鸣谢与声明

- 架构灵感源自 [codex-with-chatgpt](https://github.com/XiaoDuoYa/codex-with-chatgpt)，针对 **Google Antigravity** 与 **Gemini Web** 原生自定义 MCP 连接器进行了完整重构与适配。
- [提交问题](https://github.com/2580m/antigravity-with-gemini/issues)

> [!CAUTION]
> 本项目为独立的开源社区项目，与 Google 无隶属、关联或背书关系。软件按“现状（AS IS）”基于 [MIT 许可证](LICENSE) 提供。

<p align="center">
  <a href="https://github.com/2580m/antigravity-with-gemini/graphs/contributors"><img src="https://contrib.rocks/image?repo=2580m/antigravity-with-gemini" alt="Contributors" /></a>
</p>
