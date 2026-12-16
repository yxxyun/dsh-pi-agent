# dsh-pi-agent

**中文** | [English](README.en.md)

> **这是一个移植版。** 原插件由 [@Micheleww](https://github.com/Micheleww)
> 开发（[Micheleww/dsh-pi-agent](https://github.com/Micheleww/dsh-pi-agent)），面向 DSH
> 0.1.0-rc.7。本仓库是该插件移植到 **DSH 0.3.0-rc.2** 的版本，带模式感知（mode-aware）
> 预设路由、Windows 启动修复、可靠的 inbox/持久化接线、稳定的原生 Pi 会话，并提交了
> `dist/`，使 `git` 安装开箱即用。完整差异摘要见 [CHANGES.md](CHANGES.md)。

把 [Pi coding agent](https://github.com/earendil-works/pi)（npm 包 [`@earendil-works/pi-coding-agent`](https://www.npmjs.com/package/@earendil-works/pi-coding-agent)）作为 agent loop 跑在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（npm 包 [`@deepseek-ai/dsh`](https://www.npmjs.com/package/@deepseek-ai/dsh)）里：一个 DSH `Agent` 插件，驱动无头模式的 `pi --mode rpc` 子进程，DSH 前端（会话日志、hooks、预设、Web UI）无需任何改动即可使用。

默认情况下插件是**模式感知（mode-aware）**的：它会在 agent 预设选择器中加入 **PI 模式** / `pi` 条目，并只把在该预设下创建的会话路由到 Pi 子进程。Standard / PTC / Minimal / Creator 模式下的会话保留 DSH 原生的 `agent-loop`。旧的「所有会话都用 Pi」模式仍可通过 `modeAware: false` 启用。

> **在找以下任何一个？**
> - *“怎么在 DeepSeek Harness / DSH 里用 pi？”* —— 来对地方了。
> - *“把 DSH 的 agent-loop 换成 pi coding agent 的 loop？”* —— 使用 `modeAware: false` 并禁用原生 `agent-loop` 行，或按会话选择 **PI 模式**。
> - *“给 pi 配一个 Web UI / 浏览器前端？”* —— dsh-pi-agent + 官方 DSH web app 给 pi 完整的 Web 界面：会话持久化、hooks、预设、模型选择。
> - *“在 DSH 里用极简纯净的提示词？”* —— pi 引擎保持 ~300 token 系统提示词和四个工具，DSH 的提示词组装永远到不了模型面前。零提示词注入。
> - *“DSH 里能不能像接 Claude Code / Codex 那样接 pi？”* —— DSH 已原生支持它们；本插件以同样的方式把 pi 加为引擎选项。

```
DSH 前端（会话、hooks、预设、SQLite 持久化、Web UI）
        │
dsh-pi-agent（本插件：AgentFactory + 事件翻译 + 稳定会话关联）
        │  spawn 子进程 + stdio 上的 JSONL 协议
        │  命令：set_model / prompt / steer / abort
        ▼
pi --mode rpc --session-id dsh-<dsh-session-id>（原汁原味的 Pi agent loop）
```

插件不保存 Pi 历史副本。它从 DSH 会话 id 派生稳定的 Pi session id，并用 `--session-id` 启动子进程；Pi 首次使用时创建原生会话，之后每次 resume 打开同一个会话文件及 Pi 侧状态（包括 Pi Magic Context 数据）。DSH 仍记录翻译后的事件用于自己的 UI 和恢复，但不会再把这些事件回灌给 Pi（见[原生 Pi 会话](#原生-pi-会话)）。

## 为什么

Pi 是一个极简 harness：~300 token 的系统提示词、四个工具（`read`/`bash`/`edit`/`write`）、会话中途零注入。DSH（[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)）是一个插件化平台：持久会话、策略、审批链和完整的提示词组装注册表。

本插件让你同时拥有两者：**DSH 的工程外壳 + Pi 的纯净内核**。当会话运行在 Pi 引擎上时，模型看到的内容与在同一目录直接运行 `pi` 完全一致——没有额外的提示词段落、没有额外的工具、没有隐藏的 reminder。对于由此工厂驱动的会话，DSH 自己的提示词组装（`dsh-system-prompt`）和工具面被完全绕过。

它同时是一个干净的 A/B 实验：同一前端、同一会话格式，切换到 **PI 模式**（或禁用本插件）即可对比 DSH 原生 loop 与裸 Pi loop 的表现。

## 改变与不改变

| 层面 | 行为 |
| --- | --- |
| 系统提示词 / 工具 / 上下文 | **原封不动**——与在同一目录运行 `pi` 完全一致（`AGENTS.md` 等上下文文件由 Pi 自行加载） |
| 模型路由 | 每会话 `set_model`；被委派的子代理请求的模型优先于工厂默认值 |
| 转向（steering） | DSH 的 `send(..., 'next-turn' \| 'next-step')` 映射为 Pi 的 `steer`——可在运行中途插入指令 |
| 会话持久化 | Pi 原生会话是上下文唯一事实源（由 Pi 侧扩展如 Magic Context 管理）；DSH 事件日志仅作 UI/恢复镜像。稳定的 `dsh-<dsh-session-id>` 在 resume 时打开同一个 Pi 会话 |
| 审批 / 权限 | 适用 Pi 的本地信任模型——Pi 的工具调用不经过 DSH 的审批链 |
| 回退 | 禁用 `pi` 预设/插件条目，DSH 自己的 `dsh-agent-loop` 立即恢复生效 |
| 附件 | 用户消息中的图片（如粘贴的截图）以真实像素送达 Pi：`image` 块通过 DSH 的附件服务（`ctx.attachments.readImage`）读回，作为 base64 `images` 部分随 `prompt`/`steer` 发送；`offloaded` 图片按 DSH 的选择跳过，读取失败的图片记录日志后跳过 |

## 原生 Pi 会话

Pi 子进程拥有对话历史。create/resume 时插件派生同一个稳定的 `dsh-<dsh-session-id>`，并运行 `pi --mode rpc --session-id ...`；Pi 在当前目录的会话存储中打开原生会话，不存在时首次创建。resume 只是按 id 打开原生会话，不再重建文件。Pi session id 的具体派生规则是：用 `dsh-` 前缀加上清洗后的 DSH 会话 id（非 `A-Za-z0-9._-` 字符替换为 `_`，去掉首尾非字母数字字符；清洗后为空则使用 `session`）。

- DSH 事件日志仅作为 DSH UI 和恢复的镜像，不是上下文事实源，也不再回灌给 Pi。
- Pi 侧上下文管理（如 `@cortexkit/pi-magic-context`）在 DSH 重启后看到的是同一个稳定 Pi session id。
- 旧版插件创建的 DSH 会话（文件在 `~/.dsh/pi-sessions/` 下重建）不迁移；请新建 **PI 模式** 会话。
- 如果 DSH 事件日志中已有对话记录，但对应的 Pi 原生会话不存在或为空，create/resume 会拒绝挂载并报错（通过 `get_state` 检查 `messageCount`），不会从 DSH 日志回灌上下文。
- 必须是同一个 DSH 会话 id 和同一个工作目录，才能解析到同一个 Pi 会话。

```
首次 create：        Pi 创建原生会话 dsh-<id>
resume：             Pi 打开同一个原生会话 dsh-<id>
                    └─ Pi 上下文 + Pi Magic Context 状态保留
```

## Pi 进程生命周期

- 每个路由到 Pi 的 DSH 会话按需启动一个 Pi 子进程；启动时用 `get_state` 握手（15s 超时），失败会清理子进程和会话数据。
- 空闲达到 `idleTimeoutMs`（默认 5 分钟）后停止该 Pi 子进程；下一轮消息或模型选择再用同一个稳定 `--session-id` 懒启动，Pi 会话上下文保留。设为 `0` 可禁用空闲停止。
- 关闭时依次关闭 stdin（等待 700ms）→ SIGTERM / Windows `taskkill /T /F`（等待 1s）→ SIGKILL（等待 500ms）；`AgentHandle.dispose()` 会等待停止流程完成。
- 子进程异常退出会拒绝 pending RPC、把当前 turn 标记为错误并释放等待中的结算；下一轮命令会自动用同一个稳定 `--session-id` 重启。
- 启动失败采用指数退避（上限 8s），60s 内最多尝试 5 次；进程退出钩子会对残留的 Pi 子进程做 best-effort 清理。

## Subagent 也走 Pi

与主 loop 分离配置：provider 插件是独立的 profile 行，两个引擎可独立开关——主 loop 用 pi + 子代理用原生、主 loop 用原生 + 子代理用 pi、或两者都用 pi，任意组合。

```yaml
# Subagent 委派走 Pi 引擎（与主 loop 行互不影响）：
- insert:
    - id: subagent-pi
      name: 'dsh-pi-agent/subagent'
      config:
        providerName: pi
        # piPath: '/path/to/pi'        # 可选；默认使用插件内置 Pi CLI
        model: 'provider/model'      # 省略则用 pi 自己配置的默认模型
        timeoutMs: 600000

    - id: tool-subagent
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: pi                  # 换回 'spawn'/'fork' 即 DSH 原生子代理
        toolName: subagent
        backgroundMode: one-shot
        maxDepth: 'provider-managed'
```

每次委派在父会话的工作目录里 spawn 一个全新的 `pi -p <任务>`：纯 Pi 系统提示词、自己的工具、自己发现 `AGENTS.md`。父会话的对话、人格、工具面一概不出进程边界——`inheritsParentContext: false`，零提示词碰撞。

## 依赖

- Node.js ≥ 22.19.0（Pi 1.10.0 的要求；DSH 桌面版自带 Electron Node 24.22.3 可运行内置 Pi CLI）
- 无需单独安装 `pi`：插件依赖 `@earendil-works/pi-coding-agent@1.10.0`，默认使用其 bundled CLI（`dist/bundle/cli.js`）
- [DSH](https://www.npmjs.com/package/@deepseek-ai/dsh) **0.3.x**（`@deepseek-ai/cordis` 4.2，`dsh-agent`、`dsh-llm`、`dsh-session`、`dsh-session-data`、`dsh-scope`、`dsh-subagent`、`dsh-session-persistence` 0.3.x），profile 需暴露 `sessions`、`sessionData`、`agents`（标准前端装配）
- peer 依赖：`@deepseek-ai/cordis`、`@deepseek-ai/dsh-agent`、`@deepseek-ai/dsh-llm`、`@deepseek-ai/dsh-scope`、`@deepseek-ai/dsh-session`、`@deepseek-ai/dsh-session-data`

## 安装

`dsh-pi-agent` 0.3.x 面向 **DSH 0.3.0-rc.2**（`@deepseek-ai/dsh-agent` /
`dsh-llm` / `dsh-session` / `dsh-session-data` / `dsh-scope` / `dsh-subagent`
0.3.x）。0.2.x 系列面向 DSH 0.2.2-rc.3；0.1.x 系列面向 DSH 0.1.0-rc.7，无法在
0.2.x/0.3.x 上加载（`sessionData` 持有持久化句柄，`AgentFactory` 新增了
`createFromData`，且模式选择由 `agentPresets` 注册表驱动）。

包内自带 `dsh.bundle` manifest（根目录的 `cordis.patch.yml`）和预构建的
`dist/`，Pi CLI 也通过 `@earendil-works/pi-coding-agent` 依赖随插件安装，因此安装无需
全局安装 `pi`、无需修改 profile，也无需本地构建：

```bash
dsh plugin --profile <name> add github:sozercaniekosmosa/dsh-pi-agent
# 发布到 npm 之后也可以：
dsh plugin --profile <name> add dsh-pi-agent
```

bundle patch 会插入模式感知的 `pi-agent` 行，并把 **PI 模式** 预设加入选择器。
如果 profile 自己的 `cordis.patch.yml` 里已经有针对 `pi-agent` 的手写
`- insert:` 块，请先删除——两个 insert 会挂载两个 Pi 工厂。

如果依赖没有安装且未显式设置 `piPath`，启动时会报错并提示先 `npm install` 或设置
`piPath`。

想要固定快照而不是跟随 `main` 头指针时，可以钉住某个提交：
`github:sozercaniekosmosa/dsh-pi-agent#<sha>`。

只有在开发时才需要从源码构建：

```bash
npm install                 # 安装运行时 Pi 包与 DSH 0.3.x 类型包
npm run build               # -> dist/（已提交，这一步只是刷新）
npm pack                    # -> dsh-pi-agent-<version>.tgz
```

自己打包的 tarball 安装方式相同：

```bash
dsh plugin --profile <name> add "file:/absolute/path/dsh-pi-agent-0.3.0.tgz"
```

### 在 DSH 0.3.x 上挂载

上面的 bundle patch 覆盖了默认的模式感知部署。手动挂载仍然受支持——
`ctx.agents.setFactory` 只接受**一个**工厂，所以手动部署要么用模式感知行
（原生 loop 保持开启）：

```yaml
- insert:
    - id: pi-agent
      name: dsh-pi-agent
      config:
        cwd: '/path/to/project'
        debug: true
        # presetId: 'pi'
        # presetName: 'PI 模式'
        # presetOrder: 5
        # fallbackEngine: 'native'
```

…要么用旧的「全部换成 Pi」方式（关闭模式感知路由，禁用原生 loop）：

```yaml
- id: agent-loop
  disabled: true

- insert:
    - id: pi-agent
      name: dsh-pi-agent
      config:
        modeAware: false
```

回滚就是反过来做：去掉 `pi-agent` 的 insert（以及 `agent-loop` 的 disable，
如果有），然后重新加载——原生 loop 会重新注册。

### Windows

默认通过当前 Node 或 DSH Electron 的 Node 模式启动插件依赖中的
`node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js`，不经过
`cmd.exe`，也不依赖 PATH 上的 `pi`。只有显式覆盖为非 JS 可执行文件（例如
`.cmd` 或全局 `pi.cmd`）时才使用原来的 `cmd.exe /d /s /c` 逻辑；旧的
`piPath: 'pi'` 也会回退到内置 CLI（`src/spawn-pi.ts`）。

### 诊断

设置 `debug: true` 时，每条 RPC 命令/事件、子进程启动/停止/退出和工厂生命周期都会
追加到 `<os tmpdir>/dsh-pi-agent.log`（Windows 上是 `%TEMP%\dsh-pi-agent.log`），
并同时镜像到 stderr。

相关：[pi 生态](https://github.com/earendil-works/pi) 还有 [pi-gui](https://github.com/minghinmatthewlam/pi-gui)、[pi-hosts](https://github.com/hunvreus/pi-hosts)、[pi-zentui](https://www.npmjs.com/package/pi-zentui)；DSH 原生桥接 [Claude Code](https://www.npmjs.com/package/@deepseek-ai/dsh-subagent-claude-code) 和 [Codex](https://www.npmjs.com/package/@deepseek-ai/dsh-subagent-codex) 作为子代理引擎——dsh-pi-agent 以同样方式把 **pi** 加为引擎和 loop 选项。

## 使用

在 profile patch 层（`cordis.patch.yml`）挂载：

```yaml
# 模式感知：加入 PI 预设，并只把该预设路由到 Pi。
- insert:
    - id: pi-agent
      name: 'dsh-pi-agent'
      config:
        # piPath: '/absolute/path/to/pi'  # 可选：覆盖内置 Pi CLI
        cwd: '/path/to/your/project'      # 回退工作目录
        model: 'anthropic/claude-sonnet-4-5'  # provider/model 路由
        presetId: 'pi'
        presetName: 'PI 模式'
        debug: false

# 旧的「全部用 Pi」：所有会话都用 Pi，并禁用 agent-loop。
# - id: agent-loop
#   disabled: true
# - insert:
#     - id: pi-agent
#       name: 'dsh-pi-agent'
#       config:
#         modeAware: false

# 只禁用插件：禁用 pi-agent 行（如果为旧模式禁用过 agent-loop，记得重新启用）。
```

### 配置

| 键 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `piPath` | `string` | 内置 Pi CLI | 覆盖 Pi 可执行文件；默认使用插件依赖的 bundled CLI，`'pi'` 也回退到内置 CLI |
| `cwd` | `string` | `process.cwd()` | Pi 会话的回退工作目录（会话自身工作空间的 `cwd` 优先） |
| `model` | `string` | — | Pi 显式模型路由（`provider/model`）；设置后覆盖 DSH 会话模型并固定 Pi 模型 |
| `providerMap` | `object` | `{}` | 跟随 DSH 会话模型时，把 DSH provider id 映射为 Pi provider id；例如 `dsh-openkodo: openkodo` |
| `settings` | `object` | `{}` | 合并进 Pi `settings.json` 的覆盖项（如 `shellPath`、`shellCommandPrefix`、`defaultTools`、`defaultThinkingLevel`、`compaction`）；设置后由插件生成运行时 `agent-dir` 并链接复用原 Pi 的凭据、模型目录、会话和 npm 扩展 |
| `idleTimeoutMs` | `number` | `300000` | 无进行中的 turn 时，空闲多久后停止 Pi 子进程（毫秒）；`0` 禁用 |
| `debug` | `boolean` | `false` | 将协议诊断追加到 `<os tmpdir>/dsh-pi-agent.log` |
| `modeAware` | `boolean` | `true` | 只把 `pi` 预设路由到 Pi；`false` = 每个会话都用 Pi |
| `presetId` | `string` | `'pi'` | 加入 agent 预设名册的预设 id |
| `presetName` | `string` | `'PI 模式'` | 模式选择器中显示的预设名称 |
| `presetDescription` | `string` | 内置 | 选择器中显示的预设描述 |
| `presetOrder` | `number` | `5` | 预设排序顺序 |
| `registerPreset` | `boolean` | `true` | 是否把预设加入选择器 |
| `fallbackEngine` | `'native' \| 'pi'` | `'native'` | 未指定预设的会话所用引擎 |

模型选择优先级：`model` 配置 > DSH 会话模型（经 `providerMap` 映射） > Pi 自身默认模型。`model` 指定失败会使启动报错；DSH 模型映射后仍无法在 Pi 中找到时会记录 `[pi:model-error]` 诊断日志并保留 Pi 当前模型。

`settings` 由插件生成到 `~/.dsh/pi-agent/runtime/agent/settings.json`，再以合并后的配置加上指向原 `~/.pi/agent` 资源的链接启动 Pi；原 Pi 的 `settings.json` 不会被改写。未配置 `settings`（空对象）时保持直接使用原 Pi agent 目录。凭据、模型目录和扩展安装仍由 Pi 原目录管理，插件不复制密钥。

## 调试

设置 `debug: true`：每条 RPC 命令、事件、子进程启动/停止/退出和工厂生命周期步骤都会追加到 `<os tmpdir>/dsh-pi-agent.log`。Pi 自身的 stderr 也转发到同一日志。

## 许可证

MIT
