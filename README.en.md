# dsh-pi-agent

**English** | [中文](README.md)

> **This is a port.** The original plugin by [@Micheleww](https://github.com/Micheleww)
> ([Micheleww/dsh-pi-agent](https://github.com/Micheleww/dsh-pi-agent)) targeted DSH
> 0.1.0-rc.7. This repository is that plugin ported to **DSH 0.3.0-rc.2**, with
> mode-aware preset routing, a Windows launch fix, durable inbox/persistence
> wiring, stable native Pi sessions, and `dist/` committed so a `git` install
> works out of the box. See [CHANGES.md](CHANGES.md) for the full diff summary.

Run the [Pi coding agent](https://github.com/earendil-works/pi) ([`@earendil-works/pi-coding-agent`](https://www.npmjs.com/package/@earendil-works/pi-coding-agent)) as the agent loop inside [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) ([`@deepseek-ai/dsh`](https://www.npmjs.com/package/@deepseek-ai/dsh)): a DSH `Agent` plugin that drives a headless `pi --mode rpc` child process, so DSH's frontend — session log, hooks, presets, web UI — works unchanged.

By default the plugin is **mode-aware**: it adds a **PI 模式** / `pi` entry to
the agent-preset picker and routes only sessions created under that preset to
the Pi child. Sessions in Standard / PTC / Minimal / Creator keep DSH's native
`agent-loop`. A legacy Pi-for-everything mode is still available with
`modeAware: false`.

> **Looking for one of these?**
> - *"How do I use pi inside DeepSeek Harness / DSH?"* — you are in the right place.
> - *"Swap the DSH agent-loop for the pi coding agent loop?"* — use `modeAware: false` and disable the native `agent-loop` row, or select **PI 模式** per session.
> - *"Run pi with a web UI / browser frontend?"* — dsh-pi-agent + the official DSH web app gives pi the full web interface: session persistence, hooks, presets, model selection.
> - *"Use a minimal clean prompt inside DSH?"* — the pi engine keeps its ~300-token system prompt and four tools; DSH's prompt assembly never reaches the model. Zero prompt injection.
> - *"Claude Code / Codex subagents inside DSH?"* — DSH already supports those natively; this plugin adds pi as an engine option the same way.

```
DSH frontend (sessions, hooks, presets, SQLite persistence, web UI)
        │
dsh-pi-agent  (this plugin: AgentFactory + event translation + stable session mapping)
        │  spawn + JSONL over stdio
        │  commands: set_model / prompt / steer / abort
        ▼
pi --mode rpc --session-id dsh-<dsh-session-id>   (the Pi agent loop, untouched)
```

The plugin keeps no Pi history copy. It derives a stable Pi session id from the DSH session id and starts the child with `--session-id`, so Pi creates its native session on first use and reopens the same file and Pi-side state (including Pi Magic Context data) on every resume. DSH still records translated events for its own UI and recovery, but never replays them into Pi (see [Native Pi sessions](#native-pi-sessions)).

## Why

Pi is a minimal harness: a ~300-token system prompt, four tools (`read`/`bash`/`edit`/`write`), and zero mid-session injections. DSH ([DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)) is a plugin-based platform: durable sessions, policies, approval chains, and a full prompt-assembly registry.

This plugin gives you both at once: **DSH's engineering shell around Pi's clean engine.** When a session runs on the Pi engine, the model sees exactly what it would see running `pi` directly in the same working directory — no extra prompt sections, no extra tools, no hidden reminders. DSH's own prompt assembly (`dsh-system-prompt`) and tool surface are bypassed entirely for sessions driven by the Pi factory.

It also makes a clean A/B experiment: same frontend, same session format, switch to **PI 模式** (or disable the plugin) to compare DSH's native loop against the bare Pi loop.

## What changes vs. what doesn't

| Layer | Behavior |
| --- | --- |
| System prompt / tools / context | **Untouched** — identical to running `pi` in the same directory (context files like `AGENTS.md` are loaded by Pi itself) |
| Model routing | `set_model` per session; a delegated subagent's requested model wins over the factory default |
| Steering | DSH `send(..., 'next-turn' \| 'next-step')` maps to Pi's `steer` — inject instructions mid-run |
| Session persistence | Pi's native session is the context source of truth (Pi-side extensions such as Magic Context manage it); DSH's event log mirrors the conversation for the UI and recovery. The stable `dsh-<dsh-session-id>` opens the same Pi session on resume |
| Approval / permissions | Pi's local-trust model applies — Pi tool calls do not pass through DSH's approval chain |
| Fallback | Disable the `pi` preset/plugin entry and DSH's own `dsh-agent-loop` becomes active again immediately |
| Attachments | Images in user messages (such as pasted screenshots) reach Pi as real pixels: `image` blocks are read back through DSH's attachment service (`ctx.attachments.readImage`) and sent as base64 `images` parts on `prompt`/`steer`; `offloaded` images are skipped per DSH's decision, and unreadable images are logged and skipped |

## Native Pi sessions

The Pi child owns the conversation history. On create/resume the plugin derives the same stable `dsh-<dsh-session-id>` and runs `pi --mode rpc --session-id ...`; Pi opens its native session in the current directory's session store, or creates it on first use. Resume is a lookup of that native session, not a rebuild. The id is derived as `dsh-` plus the sanitized DSH session id (characters outside `A-Za-z0-9._-` become `_`, leading/trailing non-alphanumeric characters are trimmed, and an empty result falls back to `session`).

- DSH's event log is a mirror for the DSH UI and recovery; it is not the context source and is not replayed into Pi.
- Pi-side context managers (such as `@cortexkit/pi-magic-context`) see the same stable Pi session id across DSH restarts.
- DSH sessions created by earlier plugin versions, which rebuilt files under `~/.dsh/pi-sessions/`, are not migrated; start a new **PI 模式** session.
- If the DSH event log already contains conversation events but the matching native Pi session is absent or empty, create/resume refuses to attach and reports an error (verified through `get_state` / `messageCount`) instead of replaying DSH history into Pi.
- The same DSH session id and working directory are required to resolve the same Pi session.

```
first create:        Pi creates native session dsh-<id>
resume:              Pi opens the same native session dsh-<id>
                     └─ Pi context + Pi Magic Context state preserved
```

## Pi process lifecycle

- Each DSH session routed to Pi starts one Pi child on demand; startup performs a `get_state` handshake (15s timeout), and a failed start cleans up the child and session data.
- An idle child is stopped after `idleTimeoutMs` (default 5 minutes); the next prompt or model selection lazily restarts it with the same stable `--session-id`, preserving the Pi session context. Set `0` to disable idle shutdown.
- Shutdown is graceful: close stdin (wait 700ms) → SIGTERM / Windows `taskkill /T /F` (wait 1s) → SIGKILL (wait 500ms); `AgentHandle.dispose()` awaits the stop sequence.
- An unexpected child exit rejects pending RPCs, marks the active turn as an error, and releases turn-settlement waiters; the next command automatically restarts the child with the same stable `--session-id`.
- Failed starts back off exponentially (capped at 8s) with at most 5 attempts per 60s; a `process.once('exit')` hook best-effort terminates leftover Pi children on abrupt host exit.

## Subagents on Pi

Separate config from the main loop: the provider plugin is its own profile row, and the two engines are independently switchable — `pi` main loop with native subagents, native main loop with `pi` subagents, or both on `pi`.

```yaml
# Subagent delegation on the Pi engine (independent of the main loop row):
- insert:
    - id: subagent-pi
      name: 'dsh-pi-agent/subagent'
      config:
        providerName: pi
        # piPath: '/path/to/pi'        # optional; defaults to the bundled Pi CLI
        model: 'provider/model'      # omit for pi's configured default
        timeoutMs: 600000

    - id: tool-subagent
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: pi                  # 'spawn'/'fork' for DSH-native children
        toolName: subagent
        backgroundMode: one-shot
        maxDepth: 'provider-managed'
```

Each delegation spawns a fresh `pi -p <task>` in the parent session's working directory: bare Pi system prompt, its own tools, its own `AGENTS.md` discovery. Nothing from the parent conversation, persona, or tool surface crosses the process boundary — `inheritsParentContext: false`, zero prompt collision.

## Requirements

- Node.js ≥ 22.19.0 (required by Pi 1.10.0; the DSH desktop app's Electron Node 24.22.3 can run the bundled Pi CLI)
- No separate `pi` install needed: the plugin depends on `@earendil-works/pi-coding-agent@1.10.0` and uses its bundled CLI (`dist/bundle/cli.js`) by default
- [DSH](https://www.npmjs.com/package/@deepseek-ai/dsh) **0.3.x** (`@deepseek-ai/cordis` 4.2, `dsh-agent`, `dsh-llm`, `dsh-session`, `dsh-session-data`, `dsh-scope`, `dsh-subagent`, `dsh-session-persistence` 0.3.x) with a profile exposing `sessions`, `sessionData`, `agents` (the standard frontend assembly)
- Peer deps: `@deepseek-ai/cordis`, `@deepseek-ai/dsh-agent`, `@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-scope`, `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-session-data`

## Install

`dsh-pi-agent` 0.3.x targets **DSH 0.3.0-rc.2** (`@deepseek-ai/dsh-agent` /
`dsh-llm` / `dsh-session` / `dsh-session-data` / `dsh-scope` / `dsh-subagent`
0.3.x). The 0.2.x line targeted DSH 0.2.2-rc.3; the 0.1.x line targeted DSH
0.1.0-rc.7 and does not load on 0.2.x/0.3.x (`sessionData` owns persistence
handles, `AgentFactory` gained `createFromData`, and the `agentPresets` registry
drives mode selection).

The package ships a `dsh.bundle` manifest (`cordis.patch.yml` at its root) and a
prebuilt `dist/`; the Pi CLI is installed with the package as the
`@earendil-works/pi-coding-agent` dependency, so an install needs no global
`pi`, no profile edit, and no local build:

```bash
dsh plugin --profile <name> add github:sozercaniekosmosa/dsh-pi-agent
# or, once published:
dsh plugin --profile <name> add dsh-pi-agent
```

The bundle patch inserts the mode-aware `pi-agent` row and adds the **PI 模式**
preset to the picker. If the profile already carries a manual `- insert:` block
for `pi-agent` in its own `cordis.patch.yml`, delete it first — two inserts
would mount two Pi factories.

If the dependency is missing and no `piPath` is set, startup reports an error
asking you to run `npm install` or set `piPath` explicitly.

Pin a commit when you want a fixed snapshot rather than `main`'s head:
`github:sozercaniekosmosa/dsh-pi-agent#<sha>`.

Building from source is only needed for development:

```bash
npm install                 # installs the runtime Pi package and DSH 0.3.x type packages
npm run build               # -> dist/ (committed, so this is a refresh)
npm pack                    # -> dsh-pi-agent-<version>.tgz
```

A self-built tarball installs the same way:

```bash
dsh plugin --profile <name> add "file:/absolute/path/dsh-pi-agent-0.3.0.tgz"
```

### Mounting on DSH 0.3.x

The bundle patch above covers the default mode-aware deployment. Mounting by
hand is still supported — `ctx.agents.setFactory` accepts exactly **one**
factory, so a manual deployment is either the mode-aware row (native loop stays
on):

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

…or the legacy Pi-only swap (mode-aware routing off, native loop disabled):

```yaml
- id: agent-loop
  disabled: true

- insert:
    - id: pi-agent
      name: dsh-pi-agent
      config:
        modeAware: false
```

Rollback is the inverse: drop the `pi-agent` insert (and the `agent-loop`
disable, if any), then reload — the native loop registers again.

### Windows

By default the plugin starts the bundled
`node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js` with the
current Node or DSH Electron in Node mode, without `cmd.exe` or PATH lookup.
Only an explicit non-JS executable override (such as a `.cmd` shim or a global
`pi.cmd`) uses the previous `cmd.exe /d /s /c` logic; the old `piPath: 'pi'`
also falls back to the bundled CLI (`src/spawn-pi.ts`).

### Diagnostics

With `debug: true` every RPC command/event, child start/stop/exit, and the factory lifecycle are appended to `<os tmpdir>/dsh-pi-agent.log`
(`%TEMP%\dsh-pi-agent.log` on Windows) and mirrored to stderr.

Related: the [pi ecosystem](https://github.com/earendil-works/pi) also has [pi-gui](https://github.com/minghinmatthewlam/pi-gui), [pi-hosts](https://github.com/hunvreus/pi-hosts), [pi-zentui](https://www.npmjs.com/package/pi-zentui); DSH natively bridges [Claude Code](https://www.npmjs.com/package/@deepseek-ai/dsh-subagent-claude-code) and [Codex](https://www.npmjs.com/package/@deepseek-ai/dsh-subagent-codex) as subagent engines — dsh-pi-agent adds **pi** as an engine and loop option the same way.

## Usage

Mount in the profile patch layer (`cordis.patch.yml`):

```yaml
# Mode-aware: add the PI preset and route only that preset to Pi.
- insert:
    - id: pi-agent
      name: 'dsh-pi-agent'
      config:
        # piPath: '/absolute/path/to/pi'  # optional override for the bundled Pi CLI
        cwd: '/path/to/your/project'      # fallback working directory
        model: 'anthropic/claude-sonnet-4-5'  # provider/model route
        presetId: 'pi'
        presetName: 'PI 模式'
        debug: false

# Legacy Pi-only: use Pi for every session and disable agent-loop.
# - id: agent-loop
#   disabled: true
# - insert:
#     - id: pi-agent
#       name: 'dsh-pi-agent'
#       config:
#         modeAware: false

# Disable just the plugin: disable the pi-agent row (and re-enable agent-loop
# if you had disabled it for legacy mode).
```

### Config

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `piPath` | `string` | bundled Pi CLI | Override the Pi executable; defaults to the plugin dependency's bundled CLI, and `'pi'` also falls back to the bundled CLI |
| `cwd` | `string` | `process.cwd()` | Fallback working directory for Pi sessions (a session's own workspace `cwd` wins) |
| `model` | `string` | — | Explicit Pi model route (`provider/model`); overrides DSH session selection and pins Pi's model |
| `providerMap` | `object` | `{}` | Map DSH provider ids to Pi provider ids when following DSH session models; e.g. `dsh-openkodo: openkodo` |
| `settings` | `object` | `{}` | Overrides merged into Pi `settings.json` (e.g. `shellPath`, `shellCommandPrefix`, `defaultTools`, `defaultThinkingLevel`, `compaction`); when set, the plugin launches Pi from a generated runtime `agent-dir` that links the original credentials, model catalog, sessions, and npm packages |
| `idleTimeoutMs` | `number` | `300000` | Stop the Pi child after this much idle time with no active turn (ms); `0` disables |
| `debug` | `boolean` | `false` | Append protocol diagnostics to `<os tmpdir>/dsh-pi-agent.log` |
| `modeAware` | `boolean` | `true` | Route only the `pi` preset to Pi; `false` = Pi for every session |
| `presetId` | `string` | `'pi'` | Preset id added to the agent-preset roster |
| `presetName` | `string` | `'PI 模式'` | Preset display name in the mode picker |
| `presetDescription` | `string` | built-in | Preset description shown in the picker |
| `presetOrder` | `number` | `5` | Preset sort order |
| `registerPreset` | `boolean` | `true` | Add the preset to the picker |
| `fallbackEngine` | `'native' \| 'pi'` | `'native'` | Engine for sessions that name no preset |

Model precedence: `model` config > DSH session model (provider-mapped via `providerMap`) > Pi's own default. A failing explicit `model` fails startup; a mapped DSH model that Pi cannot find logs `[pi:model-error]` and keeps Pi's current model.

`settings` is written to `~/.dsh/pi-agent/runtime/agent/settings.json`, merged over the original Pi settings, and Pi starts with links to the original `~/.pi/agent` resources; the original Pi `settings.json` is never modified. An empty `settings` object keeps using the original Pi agent directory directly. Credentials, model catalogs, and package installation stay in Pi's original directory; the plugin does not copy secrets.

## Debugging

Set `debug: true`: every RPC command, event, child-process start/stop/exit, and factory lifecycle step is appended to `<os tmpdir>/dsh-pi-agent.log`. Pi's own stderr is forwarded into the same log.

## License

MIT
