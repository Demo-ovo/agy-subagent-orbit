# Subagent Orbit

> [!WARNING]
> **声明 / Notice**：
> - **未作大众适配**：本项目为个人自用与纯视觉观赏向插件，主要基于作者个人 **Antigravity 2.0（Windows 11）** 环境与常用子代理插件（如 `claude-subagent`、`dsh-subagent`）进行适配与验证，**未针对不同操作系统、宿主版本或第三方环境做广泛兼容**。
> - **不定期维护**：作者仅按个人兴趣与需求**不定期维护**，不承诺及时回复 Issue / PR 或跟进上游变更。软件基于 **MIT License** 按“原样（AS IS）”提供，欢迎自行 Fork 魔改。
>
> *Disclaimer: Built primarily for the author's personal Antigravity 2.0 setup without broad general-audience adaptation. Maintained on an irregular, best-effort basis and provided "as is" under the MIT License.*

---

**Subagent Orbit** 是一款面向 **Antigravity 2.0** 的**纯观赏型科幻子代理可视化插件**，挂载于侧边栏（`aux_pane`）与左侧导航栏（`global`）。它不显示冗长日志、不接管对话调度、不注入 `rules/AGENTS.md` 系统提示词，只专注用极低硬件负担的动效呈现多层级子代理实时调用关系。

## 特性亮点

- **全生态子代理覆盖**：
  - **Antigravity 内置子代理**：`self`、`research`、`browser`、`image-generator`、`run_workflow` 及自定义子代理（`define_subagent`）；
  - **原生 `/swarm` 蜂群子代理**：支持 `add`（含 `n` / `tasks` 批量分片派生）、`fork`（分裂血缘线）、`model`（换模型脉冲）、`status`（状态同步）与 `kill`（终止态），并可自动串联 worker 下嵌套的多层子调用；
  - **外部 MCP 子代理**：内置适配 **Claude Code**（`claude-subagent`）与 **DeepSeek DSH**（`dsh-subagent`），并支持通过 `${PLUGIN_DATA}/adapters.json` 扩展 Codex / OpenAI 等任意外部 MCP 子代理。
- **官方品牌图标（100% 内联 SVG，零外网请求）**：
  - 中心 **Main Core** 采用官方彩色 **Google Gemini** 四色星芒；
  - 外部子代理内联 **Claude** 官方星芒、**DeepSeek** 官方鲸鱼、**OpenAI / Codex** 与 **MCP** 官方标识，`/swarm` 采用琥珀金三六边形蜂巢图标；严格满足 MCP App `default-src 'none'` 离线 CSP。
- **常驻科幻特效与低负载优化**：
  - 三种实时联动视图：**Constellation · 星轨拓扑**、**Orbital Radar · 星环轨道**、**Pulse Ribbon · 脉冲丝带**；
  - 健康节点与连线常驻双股螺旋等离子导管、双向光子尖枪彗星、内外反向双层陀螺仪光环、六边形能量护盾、雷达磷光扇形扫描与示波器常驻谐波（运行态超频高亮，静置态低速巡航）；
  - 通过预烘焙离屏星图网格、离屏径向辉光精灵、DOM/CSS 变量脏检查缓存、移除移动球体 `backdrop-filter` 与零每帧渐变分配，大幅降低 CPU/GPU 负担；自动跟随宿主深浅主题与 `prefers-reduced-motion`。
- **满编 12 节点 Demo Symphony**：点击顶部 **✦** 即可播放 18 秒三层 12 节点多模型全特效交响演示（涵括 Spawn / Message / Fork / Resume / Swarm / Complete），收到真实子代理事件时自动切回 Live 视图。

## 安装

需要系统 `PATH` 中具备 **Node.js 20+**（推荐 Node 24 以获得更快的 Hook 启动速度）。仓库已包含编译好的单文件 `dist/app.html`，运行时**零第三方 npm 依赖**，无需执行 `npm install`。

将本仓库复制到 Antigravity 插件目录：

| 平台 | 插件目录 |
| --- | --- |
| Windows 11 | `%USERPROFILE%\.gemini\config\plugins\subagent-orbit\` |
| macOS / Linux | `~/.gemini/config/plugins/subagent-orbit/` |

确保 `plugin.json`、`hooks.json`、`mcp_config.json` 与 `dist/app.html` 直接位于 `subagent-orbit/` 根目录下，重启或刷新 Antigravity 插件即可自动发现（MCP 服务名 `subagent-orbit_orbit`），从右侧面板 **+** 菜单或左侧边栏打开 **Subagent Orbit**。

本地离线自检：

```sh
node scripts/smoke-test.mjs
```

## 遥测、隐私与自定义适配器

- **隐私隔离**：Hook 与转录解析严格采用字段白名单，仅采集时间戳、短标签、模型名、耗时/轮数/费用与血缘关系，**绝不落盘或传出任何 Prompt、任务文本、消息正文或模型输出**。
- **Hook 契约**：`PreToolUse` 返回 `{"decision":"allow"}`（检测到 `permissionMode === "danger-full-access"` 时返回 `{"decision":"ask"}` 以保留宿主权限确认）；`SessionStart`、`PostToolUse`、`Stop` 返回 `{}`。
- **历史会话发现**：服务端自动合并 `${PLUGIN_DATA}/sessions.json`、事件日志与本地 `brain/` 下最近 15 个转录会话，支持嵌套 5 层子对话与 `transcript_full.jsonl` 截断回溯。
- **自定义外部适配器**：可在 `${PLUGIN_DATA}/adapters.json` 中放置 JSON 数组以接入其他 MCP 子代理：

```json
[
  {
    "id": "codex",
    "displayName": "Codex",
    "color": "#10B981",
    "accentColor": "#6EE7B7",
    "glyph": "openai",
    "serverPattern": "codex",
    "toolPattern": "^subagent_codex$|^codex_run$",
    "sessionIdRegex": "sessionId=([^\\s|]+)"
  }
]
```

## 开发与测试

```sh
npm ci
npm run build
npm test
npm run test:ui
```

- `npm run build`：类型检查并将前端重新打包为单文件 `dist/app.html`。
- `npm test`：运行全套离线冒烟测试（协议、Hook、转录解析、嵌套树、`/swarm`、隐私与体积上限）。
- `npm run test:ui`：调用本机 Chromium / Chrome / Edge 验证 320–560 px 布局边界、2× HiDPI、缩放拖拽、严格 CSP 与沙箱 `AppBridge`（可通过 `CHROME_PATH` 指定浏览器路径）。
- 独立调试前端页面时支持 URL 参数：`?demo=0`（待机态）、`?mode=orbit|ribbon`、`?theme=light`。

更多架构与协议细节见 [SPEC.md](./SPEC.md)。

## 开源协议

本项目采用 [MIT License](./LICENSE) 开源；其中内联的品牌矢量路径（Gemini、Claude、DeepSeek、OpenAI、MCP）仅作为对应工具的可视化识别标识，其商标与品牌归各自版权方所有。
