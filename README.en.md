# dsh-pi-agent

**English** | [中文](https://github.com/yxxyun/dsh-pi-agent/blob/main/README.md)

Run the Pi coding agent as a DeepSeek Harness (DSH) Agent plugin: DSH owns sessions, presets, model selection, session logs, and the Web UI; the Pi child process owns model turns and tool execution.

By default the plugin is mode-aware: it registers a **PI 模式** (`pi`) entry in the agent-preset picker. You must change DSH's **default preset** to **PI 模式** first, then start a **new session** with that default preset for the session to route to `pi --mode rpc`. Sessions started under any other preset keep using DSH's native `agent-loop`; switching them to PI mode later does not take effect.

## Features

- **PI preset**: change the default preset to **PI 模式** and then start a new session to use Pi; sessions started under Standard / PTC / Minimal / Creator or any other preset keep DSH's native loop, and switching them to PI mode later has no effect.
- **Native Pi sessions**: Pi owns conversation context. The plugin derives a stable `dsh-<DSH sessionId>` for `--session-id`; DSH's event log mirrors events for the UI and recovery and is never replayed into Pi.
- **Model managed by the plugin**: `model` pins Pi's model; when unset, the plugin maps and follows the DSH session model through `providerMap`.
- **Pi settings managed by the plugin**: `settings` overrides are merged into Pi's `settings.json` (for example `shellPath`, `shellCommandPrefix`, `defaultTools`, `defaultThinkingLevel`, `compaction`).
- **Process lifecycle**: lazy start with a 15-second `get_state` handshake; an idle child stops after `idleTimeoutMs` (default 5 minutes) and lazily restarts on the next prompt or model selection; crashes restart with backoff; leftover children are cleaned up on host exit.
- **Optional subagent provider**: `dsh-pi-agent/subagent` runs one-shot `pi -p` subagents with separate configuration from the main loop.

## Compatibility

- DSH **0.4.x**: peerDependencies require `@deepseek-ai/dsh-* >=0.4.0-rc.1 <0.5.0-0` and `@deepseek-ai/cordis >=4.3.0`.
- Node.js `>= 22.19.0` (required by Pi 1.12.0; the DSH desktop app's Electron Node 24.22.3 can run the bundled CLI).
- The plugin depends on `@earendil-works/pi-coding-agent@1.12.0` and uses its bundled CLI by default; no global `pi` install is needed.
- Pi credentials, model catalogs, and extensions remain in Pi's agent directory (default `~/.pi/agent`). Main-loop `settings` overrides are merged through a managed agent directory.

## Install

Add the local directory from DSH's Plugins manager, or install a git/npm package with the DSH CLI:

```bash
dsh plugin --profile <name> add github:yxxyun/dsh-pi-agent
# Once published to npm:
dsh plugin --profile <name> add dsh-pi-agent
```

The package ships a `dsh.bundle` manifest (`cordis.patch.yml`), a prebuilt `dist/`, and the bundled Pi CLI. No global `pi` install or local build is required after installation.

Pin a commit for a fixed snapshot:

```bash
dsh plugin --profile <name> add github:yxxyun/dsh-pi-agent#<sha>
```

If the profile's `cordis.patch.yml` already contains a manual `- insert:` block for `pi-agent`, remove it first to avoid mounting two Pi factories. If the dependency is missing and `piPath` is not set, startup asks you to run `npm install` or set `piPath` explicitly.

## Usage

1. Install and enable the plugin, then restart DSH or create a new session.
2. Change DSH's **default preset** to **PI 模式** (`pi`) first, then start a **new session** using that default preset. Only sessions started this way are driven by Pi. A session started under another preset keeps using DSH's native loop even if you switch it to PI mode later; for Pi, start a new session under the PI default preset.
3. Old plugin sessions built under `~/.dsh/pi-sessions/` are not migrated; follow step 2 to change the default preset to PI mode first, then create a new session.
4. Resuming Pi's native context requires the same DSH session id and the same working directory.

### Legacy Pi-for-everything mode

With `modeAware: false` every session uses Pi; if the native `agent-loop` row is still present, disable it to avoid two factories:

```yaml
- id: agent-loop
  disabled: true

- insert:
    - id: pi-agent
      name: dsh-pi-agent
      config:
        modeAware: false
```

## Configuration

```yaml
- insert:
    - id: pi-agent
      name: dsh-pi-agent
      config:
        # Optional: pin Pi's model; overrides the DSH session model
        model: openkodo/deepseek-v4.1-flash-1214
        # Optional: when model is unset, map a DSH provider to a Pi provider
        # providerMap:
        #   dsh-openkodo: openkodo
        # Optional: overrides merged into Pi's settings.json
        settings:
          shellPath: 'D:/scoop/apps/niubash/current/niu.exe'
          shellCommandPrefix: 'export PATH="$HOME/.local/bin:$PATH"'
          defaultThinkingLevel: low
        idleTimeoutMs: 300000
```

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `piPath` | `string` | bundled Pi CLI | Override the Pi executable; omitted, empty, or `'pi'` uses the plugin's bundled CLI |
| `cwd` | `string` | `process.cwd()` | Fallback working directory for Pi sessions; the session workspace's own `cwd` wins |
| `model` | `string` | — | Explicit Pi model route (`provider/model`); overrides DSH session selection and pins Pi's model |
| `providerMap` | `object` | `{}` | Map DSH provider ids to Pi provider ids when following DSH session models |
| `settings` | `object` | `{}` | Overrides merged into Pi `settings.json`; non-empty enables the managed `agent-dir` |
| `idleTimeoutMs` | `number` | `300000` | Stop an idle Pi child after this many milliseconds with no active turn; `0` disables |
| `debug` | `boolean` | `false` | Append protocol diagnostics to `<os tmpdir>/dsh-pi-agent.log` |
| `modeAware` | `boolean` | `true` | Route only the `pi` preset to Pi; `false` uses Pi for every session |
| `presetId` | `string` | `'pi'` | Preset id added to the agent-preset roster |
| `presetName` | `string` | `'PI 模式'` | Preset display name in the mode picker |
| `presetDescription` | `string` | built-in | Preset description shown in the picker |
| `presetOrder` | `number` | `5` | Preset sort order |
| `registerPreset` | `boolean` | `true` | Add the preset to the picker |
| `fallbackEngine` | `'native' \| 'pi'` | `'native'` | Engine for sessions that name no preset |

### Model selection

Precedence: `model` config > DSH session model (provider-mapped via `providerMap`) > Pi's default model.

- With `model` set, Pi uses that model and stays on it even if the DSH session switches models. A failing explicit `model` fails startup.
- With `model` unset, the plugin sends the DSH session's `provider/model` to Pi after `providerMap` translation. If Pi cannot find the mapped model, it logs `[pi:model-error]` diagnostics and keeps its current model.
- The last successfully applied model is reapplied when the child process restarts.

### Pi settings

When `settings` is non-empty, the plugin generates `~/.dsh/pi-agent/runtime/agent/settings.json`:

- The original `~/.pi/agent/settings.json` is used as the base and the plugin `settings` overrides are merged on top.
- The original Pi `auth.json`, `models.json`, `sessions`, `npm`, and other resources are linked into the generated directory; secrets are not copied.
- The original Pi `settings.json` is never modified.
- Project-level `.pi/settings.json` still takes precedence over the agent-directory settings under Pi's own rules.
- When `settings` is empty, no overlay directory is generated and Pi uses its original agent directory directly.

### DSH Settings page: Pi management

**Settings → Pi management** manages the real Pi agent directory (`~/.pi/agent`, overridable with `PI_CODING_AGENT_DIR`), not the plugin's generated overlay directory:

- **Overview / Models**: inspect default model and resource counts; set the default model and thinking level; set or remove Provider API keys (written to `auth.json`, never echoed in the UI).
- **Packages**: list configured Pi packages and install, update, or remove them through Pi's `DefaultPackageManager` (written to the user or project `settings.json`).
- **Resources**: read-only listing of extensions, skills, prompts, and themes; the file viewer only reads inside the Pi agent directory, the current project, or installed packages.
- **Settings**: edit common settings or the raw `settings.json`; a `.bak` is kept before saving.
- **MCP**: edit the user `mcp.json` and project `.pi/mcp.json`, and run `pi mcp list` to check connections.

Secret fields in `models.json` and `mcp.json` are shown as `***` and restored from the previous values when saving; unmatched placeholders are rejected. Pi configuration changes take effect in new Pi sessions or after Pi reloads.

## Session and process lifecycle

- Each DSH session routed to Pi starts one Pi child on demand; startup runs a `get_state` handshake and a failed start cleans up the child and session data.
- Pi's native session id is `dsh-` plus the sanitized DSH session id: characters outside `A-Za-z0-9._-` become `_`, leading/trailing non-alphanumeric characters are trimmed, and an empty result falls back to `session`.
- If the DSH event log already contains conversation events but the matching native Pi session is missing or empty (`get_state` reports `messageCount` 0), create/resume refuses to attach and reports an error instead of replaying DSH history into Pi.
- After `idleTimeoutMs` of inactivity, the Pi child stops; the next prompt or model selection lazily restarts it with the same `--session-id`.
- Shutdown is graceful: close stdin (wait 700 ms) → SIGTERM / Windows `taskkill /T /F` (wait 1 s) → SIGKILL (wait 500 ms).
- An unexpected child exit rejects pending RPCs, marks the active turn as an error, and releases turn-settlement waiters; the next command restarts the child automatically.
- Failed starts back off exponentially (capped at 8 seconds) with at most 5 attempts per 60 seconds; a host-exit hook best-effort terminates leftover Pi children.

## Limitations and security boundaries

- **Pi tools are outside DSH approval/sandboxing**: Pi's `bash` and other tools run under Pi's own settings and trust model; DSH permission policies do not intercept Pi tool calls.
- **Pi's bash is controlled by Pi settings**: `shellPath` and `shellCommandPrefix` can be set in `settings`; otherwise Pi's original agent-directory settings or platform defaults apply.
- **DSH prompts and tools are not injected into Pi**: Pi sessions use the system prompt, tools, context files, and extensions Pi loads itself; DSH's `dsh-system-prompt` and native tool surface do not enter that session.
- **Credentials and extensions remain Pi-managed**: the plugin does not copy API keys; `models.json`, `auth.json`, installed extensions, and session files stay in Pi's agent directory.
- **Preset ownership is fixed**: you must change the default preset to PI mode before creating a new session; a session created under another preset keeps its engine even if switched to PI mode later. For Pi, follow step 2 under Usage to create a new session.
- **Old sessions are not migrated**: sessions created under the earlier `~/.dsh/pi-sessions/` rebuild scheme are not migrated automatically.

## Subagents (optional)

The subagent provider is a separate profile row, independent of the main loop row. Each delegation starts a fresh `pi -p <task>` process without inheriting parent context (`inheritsParentContext: false`) and uses Pi's own system prompt, tools, and `AGENTS.md` discovery. The main loop's `model` / `providerMap` / `settings` do not automatically apply to the subagent row.

```yaml
- insert:
    - id: subagent-pi
      name: 'dsh-pi-agent/subagent'
      config:
        providerName: pi
        # piPath: '/path/to/pi'        # optional; bundled CLI by default
        # model: 'provider/model'      # optional; omit for Pi's configured default
        # cwd: '/path/to/project'      # optional; inherits the parent cwd when omitted
        # args: ['--no-context-files'] # optional; appended to every pi invocation
        timeoutMs: 600000

    - id: tool-subagent
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: pi
        toolName: subagent
        backgroundMode: one-shot
        maxDepth: 'provider-managed'
```

## Diagnostics

With `debug: true`, RPC commands/events, child start/stop/exit, factory lifecycle steps, and model errors are appended to `<os tmpdir>/dsh-pi-agent.log` (`%TEMP%\dsh-pi-agent.log` on Windows) and mirrored to stderr. Pi's own stderr is forwarded to the same log.

## Development

```bash
npm install
npm run build       # refresh dist/
npm run typecheck
node harness.mjs    # end-to-end test
```

`dist/` is a committed build artifact; rebuild it after changing `src/`.

## Origin and license

Original plugin by [@Micheleww](https://github.com/Micheleww) ([Micheleww/dsh-pi-agent](https://github.com/Micheleww/dsh-pi-agent), targeting DSH 0.1.0-rc.7). This repository is an independently maintained DSH 0.4.x port; see [CHANGES.md](https://github.com/yxxyun/dsh-pi-agent/blob/main/CHANGES.md) for details.

License: MIT; original copyright and permission notices are in [LICENSE](https://github.com/yxxyun/dsh-pi-agent/blob/main/LICENSE).
