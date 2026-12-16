/**
 * PiRpcClient — thin lifecycle adapter around the official `RpcClient` from
 * `@earendil-works/pi-coding-agent`.
 *
 * The official client owns the RPC protocol state machine: command/response
 * correlation, request ids, response timeouts, typed command methods, and event
 * dispatch. Its own `start()` hardcodes `spawn("node", [cliPath, ...])`, which
 * cannot run the plugin's bundled CLI under DSH Electron (`process.execPath` +
 * `ELECTRON_RUN_AS_NODE`) or honour a `.cmd`/exe `piPath` override on Windows.
 * This adapter therefore keeps only process startup/teardown (via
 * `piSpawnSpec`) and JSONL stdout wiring; every command and event goes through
 * the official `RpcClient`.
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { resolve } from 'node:path'
import { RpcClient, type RpcSessionState } from '@earendil-works/pi-coding-agent'
import { piSpawnSpec } from './spawn-pi.ts'

/** Minimal structural types mirroring Pi's RPC events (kept local for loose event handling). */

export interface PiResponse {
  id?: string
  type: 'response'
  command: string
  success: boolean
  data?: unknown
  error?: string
}

/** The event envelope Pi streams on stdout during a run. */
export interface PiEvent {
  type: string
  [key: string]: unknown
}

/**
 * One base64 image part accepted by Pi's `prompt`/`steer`/`follow_up`.
 * DSH stores images as durable attachment refs, so bytes are resolved through
 * the mounted attachment service before they reach this shape.
 */
export interface PiImageContent {
  type: 'image'
  /** Base64-encoded image bytes. */
  data: string
  /** e.g. `image/png`, `image/jpeg`, `image/webp`, `image/gif`. */
  mimeType: string
}

export interface PiRpcClientOptions {
  /** Pi executable override; defaults to the plugin's bundled Pi CLI. */
  piPath?: string
  /** Working directory for the Pi agent session. */
  cwd: string
  /** Initial model route (`provider/model`), e.g. `anthropic/claude-sonnet-4-5`. */
  model?: string
  /**
   * Stable Pi-native session id. Pi opens the existing session for this id in
   * the current directory, or creates one when absent, and owns its storage
   * and context management from then on.
   */
  sessionId?: string
  /** Abort signal that kills the child process. */
  signal?: AbortSignal
  /** Log sink for protocol diagnostics. */
  logger?: (line: string) => void
}

/**
 * Runtime-visible surface of the official RpcClient that this adapter wires.
 * TypeScript's `private` is compile-time only; these fields/methods are runtime
 * members of the bundled class. If Pi renames them, the adapter fails when the
 * first line or command reaches it rather than silently speaking a stale protocol.
 */
interface RpcClientInternals {
  process: ChildProcess | null
  stderr: string
  exitError: Error | null
  handleLine(line: string): void
  rejectPendingRequests(error: Error): void
}

export class PiRpcClient {
  readonly cwd: string
  private readonly proc: ChildProcess
  private readonly client: RpcClient
  private readonly internals: RpcClientInternals
  private readonly events = new EventEmitter()
  private readonly logger?: (line: string) => void
  private buffer = ''
  private closed = false

  constructor(options: PiRpcClientOptions) {
    this.cwd = resolve(options.cwd)
    this.logger = options.logger
    // A stable Pi session id is owned by Pi's native session store; without
    // one (standalone tests) the child runs ephemeral.
    const args = options.sessionId !== undefined
      ? ['--mode', 'rpc', '--session-id', options.sessionId]
      : ['--mode', 'rpc', '--no-session']
    const spec = piSpawnSpec(options.piPath, args)
    this.proc = spawn(spec.command, spec.args, {
      cwd: this.cwd,
      env: spec.env ?? process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: spec.shell,
      ...(spec.windowsVerbatimArguments === undefined ? {} : { windowsVerbatimArguments: spec.windowsVerbatimArguments }),
    })

    // The official client's protocol engine is used without its `start()`;
    // inject our child process so it owns send/response/event handling from
    // the very first command.
    this.client = new RpcClient()
    this.internals = this.client as unknown as RpcClientInternals
    this.internals.process = this.proc
    this.internals.stderr = ''
    this.internals.exitError = null

    this.proc.stdout!.setEncoding('utf8')
    this.proc.stdout!.on('data', (chunk: string) => this.onData(chunk))
    this.proc.stdout!.on('end', () => this.flushBuffer())
    this.proc.stderr!.setEncoding('utf8')
    this.proc.stderr!.on('data', (chunk: string) => {
      const text = chunk.trimEnd()
      this.internals.stderr += chunk
      this.logger?.(`[pi:stderr] ${text}`)
    })
    this.proc.stdin!.on('error', (error) => {
      const failure = new Error(`pi process stdin error: ${String(error)}`)
      this.internals.exitError = failure
      this.internals.rejectPendingRequests(failure)
      this.logger?.(`[pi:stdin-error] ${String(error)}`)
    })
    this.proc.on('error', (error) => {
      const failure = new Error(`pi process error: ${String(error)}`)
      this.internals.exitError = failure
      this.internals.rejectPendingRequests(failure)
      this.logger?.(`[pi:error] ${String(error)}`)
    })
    this.proc.on('exit', (code, signal) => {
      this.flushBuffer()
      this.closed = true
      this.logger?.(`[pi:exit] code=${String(code)} signal=${String(signal)}`)
      const failure = new Error(`pi process exited (code=${String(code)} signal=${String(signal)})`)
      this.internals.exitError = failure
      this.internals.rejectPendingRequests(failure)
      this.events.emit('exit', { code, signal })
    })
    if (options.signal) {
      options.signal.addEventListener('abort', () => {
        if (!this.closed) this.proc.kill('SIGTERM')
      }, { once: true })
    }
    if (options.model) {
      const slash = options.model.indexOf('/')
      const provider = slash > 0 ? options.model.slice(0, slash) : ''
      const modelId = slash > 0 ? options.model.slice(slash + 1) : options.model
      void this.setModel(provider, modelId).catch(() => undefined)
    }
  }

  private onData(chunk: string): void {
    this.buffer += chunk
    let index: number
    while ((index = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, index)
      this.buffer = this.buffer.slice(index + 1)
      this.handleLine(line)
    }
  }

  private flushBuffer(): void {
    if (this.buffer === '') return
    const line = this.buffer
    this.buffer = ''
    this.handleLine(line)
  }

  private handleLine(line: string): void {
    if (line.trim() === '') return
    this.logger?.(`[pi:recv] ${line.slice(0, 200)}`)
    this.internals.handleLine(line)
  }

  /**
   * Send one prompt, optionally with images. Resolves once Pi accepted the
   * prompt; run completion is signalled by the `agent_settled` event.
   */
  async prompt(message: string, images?: readonly PiImageContent[]): Promise<void> {
    this.logger?.(`[pi:cmd] prompt ${message.slice(0, 200)}`)
    await this.client.prompt(
      message,
      images === undefined || images.length === 0 ? undefined : images as never,
    )
  }

  /** Forward a live-run steering message, images included. */
  async steer(message: string, images?: readonly PiImageContent[]): Promise<void> {
    this.logger?.(`[pi:cmd] steer ${message.slice(0, 200)}`)
    await this.client.steer(
      message,
      images === undefined || images.length === 0 ? undefined : images as never,
    )
  }

  /** Change the active model for the child session. */
  async setModel(provider: string, modelId: string): Promise<void> {
    this.logger?.(`[pi:cmd] set_model ${provider}/${modelId}`)
    await this.client.setModel(provider, modelId)
  }

  /** Read current session state (used to verify resumed sessions). */
  async getState(): Promise<RpcSessionState> {
    this.logger?.('[pi:cmd] get_state')
    return await this.client.getState()
  }

  /** Abort the active run. */
  async abort(): Promise<void> {
    this.logger?.('[pi:cmd] abort')
    await this.client.abort()
  }

  /** Subscribe to agent events. Returns an unsubscribe function. */
  onEvent(listener: (event: PiEvent) => void): () => void {
    return this.client.onEvent((event) => {
      const piEvent = event as unknown as PiEvent
      this.logger?.(`[pi:event] ${String(piEvent.type)}`)
      listener(piEvent)
    })
  }

  /** Resolves when the child process exits. */
  onExit(listener: (info: { code: number | null; signal: NodeJS.Signals | null }) => void): () => void {
    this.events.on('exit', listener)
    return () => this.events.off('exit', listener)
  }

  get running(): boolean {
    return !this.closed
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    try {
      this.proc.kill('SIGTERM')
    } catch {
      // already gone
    }
  }
}
