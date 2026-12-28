# dsh-pi-agent

**中文** | [English](https://github.com/yxxyun/dsh-pi-agent/blob/main/README.en.md)

把 Pi coding agent 作为 DeepSeek Harness（DSH）的 Agent 插件接入：DSH 负责会话、预设、模型选择、会话日志和 Web UI，Pi 子进程负责模型对话与工具循环。

默认模式感知：插件在 agent 预设选择器中注册 **PI 模式**（`pi`）。必须先把 DSH 的**默认预设**改为 **PI 模式**，再用该默认预设启动新会话，新会话才会路由到 `pi --mode rpc`；其他预设启动的会话即使之后再改成 PI 模式也不生效，继续使用 DSH 原生 `agent-loop`。

## 功能概览

- **PI 模式预设**：必须把默认预设改为 **PI 模式**，再启动新会话才由 Pi 驱动；Standard / PTC / Minimal / Creator 等其他预设启动的会话保持 DSH 原生 loop，事后改 PI 模式无效。
- **原生 Pi 会话**：Pi 自己持有上下文。插件用 `dsh-<DSH sessionId>` 作为稳定 `--session-id`，DSH 会话日志只镜像事件用于 UI 和恢复，不回灌给 Pi。
- **模型由插件管理**：`model` 可固定 Pi 模型；未设置时按 `providerMap` 映射并跟随 DSH 会话模型。
- **Pi 设置由插件管理**：`settings` 覆盖会合并进 Pi 的 `settings.json`（如 `shellPath`、`shellCommandPrefix`、`defaultTools`、`defaultThinkingLevel`、`compaction`）。
- **进程生命周期**：按需启动，`get_state` 握手（15 秒超时）；空闲 `idleTimeoutMs`（默认 5 分钟）后自动停止子进程，下次消息或模型选择再懒启动；崩溃自动重启并退避；宿主退出时清理残留子进程。
- **可选子代理 provider**：`dsh-pi-agent/subagent` 以 `pi -p` 运行一次性子代理，与主 loop 独立配置。

## 兼容性

- DSH **0.4.x**：peerDependencies 要求 `@deepseek-ai/dsh-* >=0.4.0-rc.1 <0.5.0-0`，`@deepseek-ai/cordis >=4.3.0`。
- Node.js `>= 22.19.0`（Pi 1.12.0 要求；DSH 桌面版自带 Electron Node 24.22.3 可运行内置 CLI）。
- 插件已依赖 `@earendil-works/pi-coding-agent@1.12.0`，默认使用其内置 CLI，不需要全局安装 `pi`。
- Pi 的凭据、模型目录和扩展仍存放在 Pi 自己的 agent 目录（默认 `~/.pi/agent`）；主 loop 的 `settings` 覆盖通过托管目录合并。

## 安装

在 DSH 的插件管理（Plugins）中添加本地目录，或使用 DSH CLI 安装 git/npm 包：

```bash
dsh plugin --profile <name> add github:yxxyun/dsh-pi-agent
# 发布到 npm 后也可以：
dsh plugin --profile <name> add dsh-pi-agent
```

包内自带 `dsh.bundle` manifest（`cordis.patch.yml`）、预构建的 `dist/` 和 bundled Pi CLI，安装后不需要单独全局安装 `pi`，也不需要本地构建。

需要固定快照时钉住提交：

```bash
dsh plugin --profile <name> add github:yxxyun/dsh-pi-agent#<sha>
```

如果 profile 的 `cordis.patch.yml` 已经手写了 `pi-agent` 的 `- insert:` 块，先删除它，避免挂载两个 Pi 工厂。依赖缺失且未设置 `piPath` 时，启动会提示先 `npm install` 或显式设置 `piPath`。

## 使用

1. 安装并启用插件，重启或新开 DSH 会话。
2. 先把 DSH 的**默认预设**改成 **PI 模式**（`pi`），再用这个默认预设启动**新会话**。只有这样启动的会话才由 Pi 驱动；在其他预设下启动的会话即使之后改成 PI 模式也不管用，仍然走 DSH 原生 loop，需要 Pi 时必须重开新会话。
3. 旧版本插件创建的 `~/.dsh/pi-sessions/` 会话文件不迁移，请按第 2 条将默认预设改为 PI 模式后再新建会话。
4. 恢复 Pi 原生上下文需要同一个 DSH 会话 id 和同一个工作目录。

### 旧的“全部用 Pi”模式

设置 `modeAware: false` 后所有会话都路由到 Pi；如果同时存在原生 `agent-loop` 行，需要禁用该行，避免两个工厂冲突：

```yaml
- id: agent-loop
  disabled: true

- insert:
    - id: pi-agent
      name: dsh-pi-agent
      config:
        modeAware: false
```

## 配置

```yaml
- insert:
    - id: pi-agent
      name: dsh-pi-agent
      config:
        # 可选：固定 Pi 模型；设置后覆盖 DSH 会话模型
        model: openkodo/deepseek-v4.1-flash-1214
        # 可选：不设 model 时，把 DSH provider 映射成 Pi provider
        # providerMap:
        #   dsh-openkodo: openkodo
        # 可选：合并进 Pi settings.json 的覆盖项
        settings:
          shellPath: 'D:/scoop/apps/niubash/current/niu.exe'
          shellCommandPrefix: 'export PATH="$HOME/.local/bin:$PATH"'
          defaultThinkingLevel: low
        idleTimeoutMs: 300000
```

| 键 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `piPath` | `string` | 内置 Pi CLI | 覆盖 Pi 可执行文件；省略、空字符串或 `'pi'` 使用插件 bundled CLI |
| `cwd` | `string` | `process.cwd()` | Pi 会话的回退工作目录；会话自身工作空间的 `cwd` 优先 |
| `model` | `string` | — | Pi 显式模型路由（`provider/model`）；设置后覆盖 DSH 会话模型并固定 Pi 模型 |
| `providerMap` | `object` | `{}` | 跟随 DSH 会话模型时，把 DSH provider id 映射为 Pi provider id |
| `settings` | `object` | `{}` | 合并进 Pi `settings.json` 的覆盖项；非空时启用托管 `agent-dir` |
| `idleTimeoutMs` | `number` | `300000` | 无进行中的 turn 时，空闲多久后停止 Pi 子进程（毫秒）；`0` 禁用 |
| `debug` | `boolean` | `false` | 将协议诊断追加到 `<os tmpdir>/dsh-pi-agent.log` |
| `modeAware` | `boolean` | `true` | 只把 `pi` 预设路由到 Pi；`false` 表示所有会话都用 Pi |
| `presetId` | `string` | `'pi'` | 加入 agent 预设名册的预设 id |
| `presetName` | `string` | `'PI 模式'` | 模式选择器中显示的预设名称 |
| `presetDescription` | `string` | 内置 | 模式选择器中显示的预设描述 |
| `presetOrder` | `number` | `5` | 预设排序顺序 |
| `registerPreset` | `boolean` | `true` | 是否把预设加入选择器 |
| `fallbackEngine` | `'native' \| 'pi'` | `'native'` | 未指定预设的会话所用引擎 |

### 模型选择

优先级：`model` 配置 > DSH 会话模型（经 `providerMap` 映射）> Pi 自身默认模型。

- 设置 `model` 后，Pi 固定使用该模型；DSH 会话中途切换模型不会改变 Pi 模型。显式 `model` 无法在 Pi 中应用时启动报错。
- 未设置 `model` 时，插件把 DSH 会话的 `provider/model` 按 `providerMap` 映射后发给 Pi；Pi 找不到映射后的模型时记录 `[pi:model-error]` 诊断日志，并保留 Pi 当前模型。
- 最近一次成功应用的模型会在子进程重启后重新应用。

### Pi 设置

`settings` 非空时，插件会生成 `~/.dsh/pi-agent/runtime/agent/settings.json`：

- 以原 `~/.pi/agent/settings.json` 为基础，合并插件 `settings` 覆盖项。
- 原 Pi 的 `auth.json`、`models.json`、`sessions`、`npm` 等资源通过链接复用，不复制密钥。
- 原 Pi 的 `settings.json` 不会被改写。
- Pi 项目级 `.pi/settings.json` 仍按 Pi 规则优先于 agent 目录设置。
- `settings` 为空对象时，不生成覆盖目录，Pi 直接使用原 agent 目录。

### DSH 设置页：Pi 管理

DSH 的 **设置 → Pi 管理** 直接管理真实 Pi 目录（`~/.pi/agent`，可用 `PI_CODING_AGENT_DIR` 覆盖），不修改上面生成的插件覆盖目录：

- **概览 / 模型**：查看默认模型与资源计数；设置默认模型、思考级别；设置或移除 Provider API Key（写入 `auth.json`，界面不回显）。
- **扩展与包**：查看已配置包，安装/更新/移除 Pi 包（写入用户或项目 `settings.json`）；安装与移除通过 Pi 官方 `DefaultPackageManager`。
- **资源**：只读列出扩展、技能、提示词、主题；内容预览仅允许读取 Pi agent 目录、当前项目和已安装包内的文件。
- **设置**：编辑常用项或直接编辑 `settings.json`；保存前保留 `.bak`。
- **MCP**：编辑用户级 `mcp.json` 与项目级 `.pi/mcp.json`，并可运行 `pi mcp list` 检查连接。

`models.json` 与 `mcp.json` 中的密钥字段以 `***` 显示，保存时从原值还原；无法匹配的占位符会拒绝保存。Pi 配置修改在新 Pi 会话或重载 Pi 后生效。

## 会话与进程生命周期

- 每个路由到 Pi 的 DSH 会话按需启动一个 Pi 子进程；启动时执行 `get_state` 握手，失败会清理子进程和会话数据。
- Pi 原生会话 id 为 `dsh-` 加清洗后的 DSH 会话 id：非 `A-Za-z0-9._-` 字符替换为 `_`，去掉首尾非字母数字字符，为空时用 `session`。
- 如果 DSH 事件日志已有对话记录，但对应 Pi 原生会话不存在或为空（`get_state` 的 `messageCount` 为 0），create/resume 会拒绝挂载并报错，不会从 DSH 日志回灌上下文。
- 空闲达到 `idleTimeoutMs` 后停止 Pi 子进程；下一次 prompt 或模型选择用同一个 `--session-id` 懒启动。
- 停止顺序：关闭 stdin（等待 700ms）→ SIGTERM / Windows `taskkill /T /F`（等待 1s）→ SIGKILL（等待 500ms）。
- 子进程异常退出会拒绝 pending RPC、把当前 turn 标记为错误并释放等待中的结算；下一轮命令自动重启。
- 启动失败采用指数退避（上限 8 秒），60 秒内最多尝试 5 次；宿主退出时对残留 Pi 子进程做 best-effort 清理。

## 限制与安全边界

- **Pi 工具不受 DSH 审批/沙箱约束**：Pi 的 `bash` 等工具按 Pi 自己的设置和信任模型执行；DSH 的权限策略不会拦截 Pi 工具调用。
- **Pi 的 bash 由 Pi 设置决定**：`shellPath`、`shellCommandPrefix` 可写在 `settings` 中；未配置时沿用 Pi 原 agent 目录的设置或平台默认值。
- **DSH 提示词/工具面不注入 Pi**：Pi 会话按 Pi 自己加载的系统提示词、工具、上下文文件和扩展运行；DSH 的 `dsh-system-prompt` 和原生工具面不会进入该会话。
- **凭据和扩展仍归 Pi 管理**：插件不复制 API key；`models.json`、`auth.json`、已安装扩展和会话文件保留在 Pi 的 agent 目录。
- **会话预设归属固定**：必须先将默认预设设为 PI 模式再新建会话；其他预设创建的会话即使之后改成 PI 模式也不会切换引擎，需要 Pi 时请按“使用”第 2 条新建会话。
- **旧会话不迁移**：旧版 `~/.dsh/pi-sessions/` 重建方案创建的会话不会自动迁移到原生 Pi 会话。

## 子代理（可选）

子代理 provider 是独立的 profile 行，与主 loop 行互不影响；它启动全新的 `pi -p <任务>` 进程，不继承父会话上下文（`inheritsParentContext: false`），使用 Pi 自己的系统提示词、工具和 `AGENTS.md` 发现。主 loop 的 `model` / `providerMap` / `settings` 不会自动作用于子代理行。

```yaml
- insert:
    - id: subagent-pi
      name: 'dsh-pi-agent/subagent'
      config:
        providerName: pi
        # piPath: '/path/to/pi'        # 可选；默认 bundled CLI
        # model: 'provider/model'      # 可选；省略用 Pi 自己的默认模型
        # cwd: '/path/to/project'      # 可选；省略继承父会话 cwd
        # args: ['--no-context-files'] # 可选；追加给每次 pi 调用
        timeoutMs: 600000

    - id: tool-subagent
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: pi
        toolName: subagent
        backgroundMode: one-shot
        maxDepth: 'provider-managed'
```

## 诊断

设置 `debug: true` 后，RPC 命令/事件、子进程启动/停止/退出、工厂生命周期和模型错误都会追加到 `<os tmpdir>/dsh-pi-agent.log`（Windows 为 `%TEMP%\dsh-pi-agent.log`），并镜像到 stderr。Pi 自身的 stderr 也转发到同一日志。

## 开发

```bash
npm install
npm run build       # 刷新 dist/
npm run typecheck
node harness.mjs    # 端到端测试
```

`dist/` 为提交产物；修改 `src/` 后需要重新构建。

## 来源与许可证

原插件由 [@Micheleww](https://github.com/Micheleww) 开发（[Micheleww/dsh-pi-agent](https://github.com/Micheleww/dsh-pi-agent)，面向 DSH 0.1.0-rc.7）；本仓库是独立维护的 DSH 0.4.x 适配版本，详细变更见 [CHANGES.md](https://github.com/yxxyun/dsh-pi-agent/blob/main/CHANGES.md)。

许可证：MIT；原始版权与许可声明见 [LICENSE](https://github.com/yxxyun/dsh-pi-agent/blob/main/LICENSE)。
