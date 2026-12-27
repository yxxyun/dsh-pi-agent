# Changes relative to upstream (Micheleww/dsh-pi-agent)

Upstream targeted **DSH 0.1.0-rc.7**. This tree is ported to **DSH 0.4.0-rc.1**
(`@deepseek-ai/cordis` 4.3, `dsh-agent`, `dsh-llm`, `dsh-session`,
`dsh-session-data`, `dsh-scope`, `dsh-subagent`, `dsh-session-persistence`
0.4.0-rc.1) and keeps the earlier 0.3.x and 0.2.x notes below.

## DSH 0.4.x port (0.4.0)

### AgentFactory single entry

- `PiAgentFactory` and `ModeAwareAgentFactory` implement the 0.4
  `AgentFactory.start(ownerCtx, request)` contract instead of the removed
  `createAgent` / `createFromData` / `resume` methods. The dispatcher routes
  `create` by `meta.agentPreset`, `data` by the session log's preset, and
  `resume` by the stored preset.
- Create/resume acquisition forwards caller and owner cancellation to
  `ctx.sessionData.create/open` through a fused AbortSignal; a `data` request
  takes ownership of the supplied writer and closes it on failure.
- `installModeDispatcher` patches only the native factory's `start` method and
  restores the original descriptor on dispose. Native factory lookup resolves
  the 0.4 `AgentLoop.factory` holder because the service no longer exposes
  `start` directly.
- `PiAgent` implements the new `Agent.wake()` member and latches a wake behind
  an active driver so queued input still runs after an abort converges.
- The subagent provider drops the removed `SubagentCapabilities.outputSchema`
  field and returns the final assistant text.

### Pi management page in DSH Settings

- New Host service `PiManagerService` (`TypertRemoteService` namespace
  `piManager`, registered through `ctx.typert.register`) plus the client
  `settings.section` entry registered by `client.js`.
- The page manages the real Pi agent directory (`~/.pi/agent` or
  `PI_CODING_AGENT_DIR`): default model and thinking level, Provider API keys
  (`auth.json`), Pi packages (`DefaultPackageManager`), read-only resource
  listing and file preview, `settings.json` common/raw editing, and user/project
  `mcp.json` editing with `pi mcp list`.
- Stored secrets in `auth.json`, `models.json`, and `mcp.json` are masked as
  `***` before reaching the client and restored from the previous file on save;
  unmatched placeholders are rejected. JSON writes are atomic and keep `.bak`;
  `models.json` is validated by reloading `ModelRuntime` and rolled back on
  error.
- Local package removal resolves relative settings sources against the Pi
  settings scope (agent directory or `.pi`) so removal works regardless of the
  Host process cwd.

### Pi SDK 1.12.0

- Upgraded `@earendil-works/pi-coding-agent` from `1.10.0` to `1.12.0`; the
  bundled Pi CLI/RPC entry and the SDK used by the management page come from
  the same package. Verified typecheck/build, the `pi --mode rpc` startup
  handshake, and management-page read against the real Pi directory.

### Dependency ranges

- `peerDependencies` for `@deepseek-ai/dsh-*` moved to
  `>=0.4.0-rc.1 <0.5.0-0`; `@deepseek-ai/cordis` to `>=4.3.0`.
- Dev dependencies moved to the 0.4.0-rc.1 packages, with `dsh-agent-loop`
  added for local type-checking of the dispatcher.
- Added `@deepseek-ai/dsh-typert-protocol` for the Pi management Host RPC.

## DSH 0.3.x port and mode-aware routing (0.3.0)

### Mode-aware preset routing (default)

- New `src/mode.ts`: registers a `pi` Agent preset in `agentPresets` and wraps
  the native `agent-loop` factory with a dispatcher. Sessions created with
  `meta.agentPreset === 'pi'` run on Pi; every other preset delegates to DSH's
  own loop. The native `agent-loop` row must stay enabled.
- `installModeDispatcher` patches `createAgent`, `resume`, and the new
  `createFromData` entry points, binds the original methods before wrapping,
  and restores the original descriptors on dispose.
- Resume preset lookup uses the 0.3 `sessionData.open(id, { mode: 'read' })`
  API instead of the removed persistence stat/read handle API.
- `apply()` installs synchronously when `agentLoop` is already active (avoids
  a race with startup plugins such as the headless runner that also await the
  loader), and falls back to `loader.await()` otherwise.
- Legacy Pi-only mode remains available with `modeAware: false` (or when no
  native `agent-loop` row is present). New config keys: `modeAware`,
  `presetId`, `presetName`, `presetDescription`, `presetOrder`,
  `registerPreset`, `fallbackEngine`.

### SessionData / AgentFactory 0.3 API

- `src/factory.ts` now uses `ctx.sessionData.create()` / `ctx.sessionData.open()`
  and `ctx.sessions.prepare(data, { mode })`; the removed `sessionPersistence`
  handle read/append flow is gone (`sessionPersistence` is only checked for
  presence before resume).
- Implements `AgentFactory.createFromData()` for forks/handover data; closes
  the acquired data on every failure path and on agent teardown.
- Publication order follows `dsh-agent-loop` 0.3: flush unstored seed/closer
  data, enter/announce the Session, run `setup(agent.ctx, agent)` (so setup may
  append durable events such as `agent-preset/selected`), then enter/announce
  the Agent.
- `inject` now includes `sessionData`; `@deepseek-ai/dsh-session-data` was
  added to peer/dev dependencies and `dsh-subagent`/`dsh-session` etc. are
  aligned to 0.3.0-rc.2.

### Bundle manifest

- `package.json` ships `dsh.manifestVersion: 1` + `dsh.bundle.patch:
  ./cordis.patch.yml` and includes the patch in `files`, so
  `dsh plugin add github:yxxyun/dsh-pi-agent` installs the bundle
  and adds **PI mode** to the picker without manual profile edits.
- `cordis.patch.yml` inserts the mode-aware `pi-agent` row and documents the
  optional config keys; `piPath` is now only an optional override of the
  plugin's bundled Pi CLI.

### Native Pi sessions (0.3.0)

- `src/factory.ts` no longer rebuilds a Pi session file from DSH's event log.
  It derives a stable Pi-native session id from the DSH session id and starts
  the child with `--session-id`, so Pi owns its native session storage and
  Pi-side context state across DSH restarts. The id is `dsh-` plus the
  sanitized DSH id: characters outside `A-Za-z0-9._-` become `_`, leading and
  trailing non-alphanumeric characters are trimmed, and an empty result falls
  back to `session`.
- DSH's event log remains a mirror for the DSH UI and recovery; it is not
  replayed into Pi. Sessions from earlier plugin versions (whose history lived
  in rebuilt `~/.dsh/pi-sessions/` files) are not migrated.
- `src/rpc-client.ts` replaces the `sessionFile` option (`--session`) with
  `sessionId` (`--session-id`); without an id the child still runs ephemeral
  (`--no-session`).
- When the DSH log already contains conversation events (`user/message`,
  `assistant/message`, `tool/call`, `tool/result`), the factory queries Pi's
  `get_state` after spawning and refuses to attach when the session is missing
  or empty (`messageCount === 0` or unavailable), so a resumed session cannot
  silently continue with an empty context.
- `src/factory.ts` no longer resolves the attachment service for history
  rebuilds; image forwarding on new user/steer messages remains in
  `src/pi-agent.ts`.

### Bundled Pi CLI (0.3.0)

- `package.json` now depends on `@earendil-works/pi-coding-agent@1.10.0`.
  `src/spawn-pi.ts` resolves the package's bundled `dist/bundle/cli.js`, so a
  standalone `pi` install on PATH is no longer required. The old
  `piPath: 'pi'` default is treated as an alias for the bundled CLI; explicit
  paths still override it.
- The bundled JS CLI is launched with `process.execPath` (and
  `ELECTRON_RUN_AS_NODE=1` inside Electron); explicit `.cmd` or bare
  executable overrides keep the Windows `cmd.exe` launch path.

### Official RPC client adapter (0.3.0)

- `src/rpc-client.ts` now delegates the RPC protocol to the exported
  `RpcClient` from `@earendil-works/pi-coding-agent` (command/response
  correlation, request ids, 30s response timeouts, typed command methods, and
  event dispatch). The adapter keeps only process lifecycle and JSONL stdout
  wiring, preserving the bundled CLI/Electron and Windows `piPath` launch path
  that the official `start()` hardcodes as `spawn("node")` and cannot provide.

### Pi process lifecycle (0.3.0)

- `src/rpc-client.ts` lazily starts one Pi child per agent and performs a
  `get_state` startup handshake (15s timeout); a failed start stops the child
  and closes the DSH session data before surfacing the error.
- Shutdown is graceful: close stdin and wait 700ms, then SIGTERM (or
  `taskkill /PID <pid> /T /F` for Windows `cmd.exe` wrappers) and wait 1s, then
  SIGKILL and wait 500ms. `AgentHandle.dispose()` awaits `rpc.stop()`.
- Unexpected child exits reject pending RPCs, fail the active turn with an
  error, and mark the client stopped. The next command restarts the child with
  the same stable `--session-id`; repeated failed starts back off exponentially
  (capped at 8s, at most 5 failures per 60s).
- A module-level active-child registry plus `process.once('exit')` hook
  best-effort terminates leftover Pi children on abrupt host exit.
- `idleTimeoutMs` (default 5 minutes; `0` disables) stops an idle Pi child when
  no turn is active, and the next command lazily restarts it with the same
  stable `--session-id`; idle-stop exits are ignored so a prompt arriving
  during shutdown still starts a fresh child instead of failing the turn.
- Model precedence is now plugin `model` override > DSH session
  `provider/model` (translated through `providerMap`) > Pi default. Explicit
  overrides are strict (startup fails when Pi rejects the model), DSH-mapped
  model failures log `[pi:model-error]`, and Pi remembers the last applied
  route across child restarts.
- Added `settings` config: plugin overrides are merged into a generated Pi
  `settings.json` under `~/.dsh/pi-agent/runtime/agent`; the generated agent
  dir links back to the original Pi credentials, models, sessions, and npm
  packages so launches share them without copying secrets or rewriting the
  user's Pi settings file.
- `src/pi-agent.ts` subscribes to `rpc.onExit`, abandons the in-flight stream
  attempt, and releases turn-settlement waiters so a crash cannot leave a turn
  hanging.

### Multi-turn settle race fix (0.3.0)

- `src/pi-agent.ts` now settles a turn only on Pi's `agent_settled` event.
  Settling on `agent_end` as well allowed a late `agent_settled` from the
  previous run to resolve the next turn's wait before its events arrived,
  dropping the second turn's assistant/tool events. Verified with a two-turn
  bash tool-loop harness plus a resumed Pi child.

### Windows spawn fix (0.3.0)

- `src/spawn-pi.ts` invokes `cmd.exe /d /s /c` with one fully quoted,
  verbatim command line (`windowsVerbatimArguments: true`) instead of letting
  Node's `shell: true` wrap an already-quoted command line. The old form
  stripped the outer quotes and broke `pi.cmd`'s `%~dp0` lookup on Windows.
- These `cmd.exe` rules apply to explicit `piPath` overrides (`.cmd`/`.bat`
  shims, extension-less command names, and other non-`.exe` Windows targets);
  the default bundled JS CLI is launched with `process.execPath` instead (see
  Bundled Pi CLI above).
- Explicit bare command names stay unquoted so cmd resolves them via `PATHEXT`;
  absolute paths with spaces are quoted as a whole token.
- Both `rpc-client.ts` and `subagent.ts` pass `windowsVerbatimArguments`.

### Verification

- `npm run typecheck` against the DSH 0.3.0-rc.2 type packages.
- Real DSH 0.3 headless profile (`dsh-base` + `dsh-headless` + the built
  bundle tarball): plugin load, native-loop dispatcher install, preset
  registration, `createAgent` through the Pi factory, `pi --mode rpc` child
  spawn on Windows, streamed assistant output, session persistence, and clean
  child exit all verified end to end.

## 0.2.x line

Upstream targeted **DSH 0.1.0-rc.7**. The 0.2.x line was ported to **DSH
0.2.2-rc.3** (`@deepseek-ai/cordis` 4.1, `dsh-agent`, `dsh-llm`, `dsh-session`,
`dsh-scope`, `dsh-subagent`, `dsh-session-persistence` 0.2.2-rc.3).

## Mounting

- `ctx.agents.setFactory` accepts exactly one factory and throws
  `an agent factory is already registered` on a second registration.
- For the legacy Pi-only mount (before mode-aware routing / `modeAware: false`),
  the native `agent-loop` row must be disabled, and a profile patch that changes
  its `name` is rejected by the loader (`patch: name mismatch … skipping`), so
  the swap is: `- id: agent-loop` + `disabled: true`, then insert
  `dsh-pi-agent`.
- Verified on a desktop profile: `apply` runs, the factory registers, sessions
  create/resume through the plugin, and the native loop stays off.

## Windows

- New `src/spawn-pi.ts`. On Windows `pi` is a `.cmd` shim: `spawn('pi')` throws
  `ENOENT` (CreateProcess only appends `.exe`) and `spawn('pi.cmd')` throws
  `EINVAL`. The spawn spec now builds a quoted command line and runs it through
  `cmd.exe` for `.cmd`/`.bat`/extension-less targets.
- Used by both `rpc-client.ts` (the loop) and `subagent.ts` (`pi -p`).
- The current default bundled JS CLI bypasses `cmd.exe` and is launched directly
  with the current Node/Electron executable (see Bundled Pi CLI above).

## DSH 0.2.x API port

`src/pi-agent.ts`

- `CallId` → `ToolCallId` (branded).
- Durable `assistant/chunk` events are gone. Incremental output is published as
  `agent/assistant-stream` frames (`start` / `chunk` / `end` with
  `LlmAttemptId` and a monotonic revision), and the compact provider stream
  (`AssistantStreamRecord[]` from `AssistantStreamAccumulator`) is embedded in
  the `assistant/message` event. Assistant messages can no longer cite
  `sourceEventSeqs`.
- `Session.append` surface intents are typed and `SessionSeq` is branded; the
  tool-call seq map stores `SessionSeq`.
- The packaged `Inbox` moved into `dsh-agent-loop` and is not exported, so the
  plugin ships its own durable `PiInbox`: `agent/inbox/spliced` events plus the
  live `inserted` / `claimed` / `discarded` notifications, with `claim()`
  semantics (claiming never reports a message as discarded).
- `Agent` now also requires `model`; the plugin exposes a small `Model` facade
  that records the selection and forwards it to the child via `set_model`.
- `createScope(ctx, this)` + `scope.ctx` (the `ctx.agent` shadow is gone in
  0.2.x); dispatcher payloads no longer carry `agent` from callers.
- Streaming tool results are flattened to their text blocks instead of storing
  the raw JSON envelope.
- The settle wait is armed before `prompt()` because `agent_settled` can arrive
  before the prompt response envelope.

`src/factory.ts`

- `agents.enter(agent)` + `await agents.announce(agent, source, signal)`;
  `agent/session-start` no longer exists (`agent/created` carries the source).
- `setup(ctx, agent)` now receives the agent.
- Resume uses the 0.2.x persistence handle API: `sessionPersistence.open(id,
  'write')` → `handle.read(0)` → `interruptedTurnClosers` → `sessions.prepare`
  with `seed`/`meta`/`inheritedEventCount`/`eventState`.
- Create acquires `sessionPersistence.create(header)`. Without an open write
  handle the backend never persists the plugin's events (it routes live
  `session/event` through the owning handle). Pre-publication events are
  appended explicitly, and the handle is closed on dispose (which also drains
  durability).

`src/history.ts`

- `session.events` → `session.snapshotEvents()`.
- Tool results read `toolCallId` / `isError` from the message (they moved off the
  block in 0.2.x).
- Assistant entries now carry the `usage` record Pi expects; without it Pi fails
  to load the rebuilt session file (`Cannot read properties of undefined
  (reading 'input')`).

`src/subagent.ts`

- `SubagentCapabilities` is now `{ agentOptions, agentPreset, outputSchema,
  depthLimit }`, and `SubagentRun` no longer has `localAgent`.

`src/index.ts`

- Diagnostics go to `path.join(os.tmpdir(), 'dsh-pi-agent.log')` (the hardcoded
  `/tmp/...` silently resolved to `C:\tmp` / `D:\tmp` on Windows and never
  existed) and are mirrored to stderr when `debug: true`.

## Attachments (images)

`src/pi-agent.ts`, `src/rpc-client.ts` (the exported `src/history.ts` helper
still accepts an optional `readImage` reader)

Pi's RPC surface accepts an optional `images` array on `prompt` / `steer` /
`follow_up` — but the bridge never produced it, so a session running on the Pi
loop silently lost every screenshot.

- DSH stores an attached image as `{ type: 'image', attachment: ImageAttachmentRef }`,
  a durable reference whose bytes live in the mounted attachment service
  (`ctx.attachments.readImage`). `resolveImages()` reads each block, base64
  encodes it, and returns Pi `ImageContent` parts; `offloaded` blocks keep DSH's
  own request-limit decision (text placeholder only) and an unreadable ref is
  logged and skipped instead of failing the turn.
- `runTurn()` collects the images of every claimed message (queued turn plus
  steering) and sends them with the prompt; an image-only message gets an
  `[image attachment]` prompt so Pi still starts a run. `steer()` forwards
  images on the live `steer` command.
- `buildPiSessionFile()` remains exported for programmatic callers and still
  accepts an optional `readImage` reader: image blocks become Pi `image` blocks
  instead of being dropped. A user message that carries images keeps its block
  array (pure text still uses the compact string form). The runtime factory no
  longer calls it because Pi native sessions are authoritative.
- Profiles without `@deepseek-ai/dsh-attachment` are unaffected (the service is
  optional and is looked up structurally, with no new peer dependency).

## Verification

`harness.mjs` drives the real agent against a real `pi --mode rpc` child and a
real event-sourced DSH `Session` (no DSH app):

- two turns, one of them a tool loop (bash): `turn/start` → `step/start` →
  `user/message` → `assistant/message` (text) → `assistant/message`
  (tool-call) → `tool/call` → `tool/result` → `step/end` / `step/start` →
  `assistant/message` → `turn/end`;
- 3 attempt starts, 13 chunks, 3 committed ends;
- `session.deriveMessages()` returns the expected user/assistant/tool sequence;
- Resume behavior (factory): a native `pi --session-id dsh-<id>` child is
  opened; when DSH history exists the factory verifies the Pi session is
  non-empty through `get_state` before attaching. `harness.mjs` now closes the
  first Pi child and resumes the same stable native session id.

## Known limitations

- No `request/header` / `request/context` events are logged, so DSH's per-request
  usage/model panels and the checkpoint-policy flush are not driven by the pi
  loop (the write handle still drains on dispose).
- DSH-native prompt assembly, approval chain, compaction and PTC tool executors
  are bypassed for pi-driven sessions by design (Pi brings its own prompt and
  tools).
- `type: 'file'` blocks (verbatim file attachments) are still not forwarded:
  DSH projects them to read-only handle text, and Pi has no file part in its
  prompt surface.
