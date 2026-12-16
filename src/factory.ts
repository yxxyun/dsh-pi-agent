/**
 * PiAgentFactory — the `AgentFactory` (`ctx.agents.setFactory`) that turns
 * DSH's frontend into a client for the Pi coding agent loop.
 *
 * When this plugin is loaded in legacy mode, every new session the frontend
 * creates is driven by a Pi child process (`pi --mode rpc`) instead of DSH's
 * own `dsh-agent-loop`. In mode-aware mode the factory is one branch of the
 * dispatcher installed by `mode.ts`. The factory mints the session data, the
 * scoped PiAgent, and the Pi RPC child, then publishes both through the same
 * ordered boundary the default loop uses (`session/created`, `agent/created`),
 * so DSH's frontend, hooks, and session log work unchanged.
 */

import type { Context } from '@deepseek-ai/cordis'
import type {
  AgentFactory,
  AgentHandle,
  AgentOptions,
  CreateAgentFromDataOptions,
  CreateAgentOptions,
  ResumeAgentOptions,
} from '@deepseek-ai/dsh-agent'
import type { Session, SessionId } from '@deepseek-ai/dsh-session'
import type { SessionData, SessionDataCreateOptions } from '@deepseek-ai/dsh-session-data'

import { PiAgent } from './pi-agent.ts'
import { PiRpcClient } from './rpc-client.ts'

/** Derive a Pi-native, stable session id from the DSH session id. */
function piSessionIdFor(id: SessionId): string {
  const sanitized = String(id)
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/^[^A-Za-z0-9]+/, '')
    .replace(/[^A-Za-z0-9]+$/, '')
  return `dsh-${sanitized === '' ? 'session' : sanitized}`
}

/** Whether the DSH log already contains conversation events that Pi must own. */
function hasConversationHistory(session: Session): boolean {
  for (const event of session.snapshotEvents()) {
    if (
      event.type === 'user/message'
      || event.type === 'assistant/message'
      || event.type === 'tool/call'
      || event.type === 'tool/result'
    ) return true
  }
  return false
}

export interface ResolvedPiModel {
  /** Route to apply in Pi; undefined keeps Pi's restored/default model. */
  route?: string
  /** True when the plugin's `model` config pins Pi's model. */
  override: boolean
  /** DSH session provider before providerMap, used for agentOptions fallback. */
  provider: string
  /** DSH session model id. */
  model: string
}

/**
 * Resolve Pi's model route with explicit precedence:
 * plugin `model` override > DSH session provider/model (provider-mapped) > Pi default.
 */
export function resolvePiModel(
  configuredModel: string | undefined,
  requested: Pick<AgentOptions, 'provider' | 'model'> | undefined,
  providerMap: Readonly<Record<string, string>> | undefined,
): ResolvedPiModel {
  let provider = ''
  let model = ''
  const requestedModel = requested?.model
  if (requestedModel !== undefined && requestedModel !== '') {
    const slash = requestedModel.indexOf('/')
    if (requested?.provider !== undefined && requested.provider !== '') {
      provider = requested.provider
      model = requestedModel
    } else if (slash > 0) {
      provider = requestedModel.slice(0, slash)
      model = requestedModel.slice(slash + 1)
    } else {
      model = requestedModel
    }
  }
  const overrideRoute = (configuredModel ?? '').trim()
  const mappedProvider = providerMap?.[provider] ?? provider
  const route = overrideRoute !== ''
    ? overrideRoute
    : mappedProvider !== '' && model !== ''
      ? `${mappedProvider}/${model}`
      : undefined
  return {
    ...(route === undefined ? {} : { route }),
    override: overrideRoute !== '',
    provider,
    model,
  }
}

export interface PiFactoryOptions {
  /** Pi executable override (defaults to the plugin's bundled Pi CLI). */
  piPath?: string
  /** Working directory for Pi sessions (defaults to process.cwd()). */
  cwd: string
  /** Explicit Pi model route (`provider/model`); overrides DSH session selection. */
  model?: string
  /** Map DSH provider ids to Pi provider ids when forwarding DSH session models. */
  providerMap?: Readonly<Record<string, string>>
  /** Pi settings.json overrides managed by the plugin config. */
  settings?: Readonly<Record<string, unknown>>
  /** Stop an idle Pi child after this many milliseconds; 0 disables (default 5 minutes). */
  idleTimeoutMs?: number
  /** Diagnostics sink; omit to keep quiet. */
  logger?: (line: string) => void
  /** Lifecycle trace sink (apply/createAgent/resume); omit to keep quiet. */
  trace?: (line: string) => void
}

export class PiAgentFactory implements AgentFactory {
  private readonly registryCtx: Context

  constructor(
    private readonly options: PiFactoryOptions,
    registryCtx: Context,
  ) {
    this.registryCtx = registryCtx
  }

  async createAgent(ownerCtx: Context, options: CreateAgentOptions): Promise<AgentHandle> {
    const id = options.sessionId
    this.options.trace?.(`createAgent id=${String(id)} meta=${JSON.stringify(options.meta)}`)
    if (options.signal?.aborted) throw new Error(`agent "${id}" creation aborted`)

    const createOptions: SessionDataCreateOptions = {
      ...(options.seed === undefined ? {} : { seed: options.seed }),
      ...(options.inheritedEventCount === undefined ? {} : { inheritedEventCount: options.inheritedEventCount }),
      ...(options.parentSource === undefined ? {} : { parentSource: options.parentSource }),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    }
    const data = await this.registryCtx.sessionData.create(
      id,
      options.meta === undefined ? undefined : { ...options.meta },
      createOptions,
    )

    let session: Session
    try {
      session = this.registryCtx.sessions.prepare(data, { mode: 'create' })
    } catch (error: unknown) {
      await data.close().catch(() => undefined)
      this.options.trace?.(`createAgent prepare FAILED id=${String(id)}: ${String(error)}`)
      throw error
    }

    const cwd = session.header.cwd ?? this.options.cwd
    try {
      const handle = await this.assembleAndPublish(
        ownerCtx, 'startup', id, session, cwd, options.agentOptions, options.signal, options.setup, data,
      )
      this.options.trace?.(`createAgent OK id=${String(id)}`)
      return handle
    } catch (error: unknown) {
      this.options.trace?.(`createAgent FAILED id=${String(id)}: ${String(error)}`)
      throw error
    }
  }

  async createFromData(
    ownerCtx: Context,
    data: SessionData,
    options: CreateAgentFromDataOptions,
  ): Promise<AgentHandle> {
    const id = data.header.id
    this.options.trace?.(`createFromData id=${String(id)} mode=${options.mode}`)
    if (options.signal?.aborted) {
      await data.close().catch(() => undefined)
      throw new Error(`agent "${id}" creation aborted`)
    }

    let session: Session
    try {
      session = this.registryCtx.sessions.prepare(data, { mode: options.mode })
    } catch (error: unknown) {
      await data.close().catch(() => undefined)
      this.options.trace?.(`createFromData prepare FAILED id=${String(id)}: ${String(error)}`)
      throw error
    }

    const source = options.mode === 'create' ? 'startup' : 'resume'
    const cwd = session.header.cwd ?? this.options.cwd
    const handle = await this.assembleAndPublish(
      ownerCtx, source, id, session, cwd, options.agentOptions, options.signal, options.setup, data,
    )
    this.options.trace?.(`createFromData OK id=${String(id)}`)
    return handle
  }

  async resume(ownerCtx: Context, options: ResumeAgentOptions): Promise<AgentHandle> {
    const id = options.resumeSessionId
    this.options.trace?.(`resume id=${String(id)}`)
    if (options.signal?.aborted) throw new Error(`agent "${id}" resume aborted`)

    // `open(..., { mode: 'write' })` claims single-writer ownership and closes
    // any interrupted final turn in the opened data. SessionData owns the write
    // handle; the factory only closes the data when the agent is torn down.
    const data = await this.registryCtx.sessionData.open(id, {
      mode: 'write',
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    })
    let session: Session
    try {
      session = this.registryCtx.sessions.prepare(data, { mode: 'restore' })
    } catch (error: unknown) {
      await data.close().catch(() => undefined)
      this.options.trace?.(`resume prepare FAILED id=${String(id)}: ${String(error)}`)
      throw error
    }

    const cwd = session.header.cwd ?? this.options.cwd
    try {
      const handle = await this.assembleAndPublish(
        ownerCtx, 'resume', id, session, cwd, options.agentOptions, options.signal, options.setup, data,
      )
      this.options.trace?.(`resume OK id=${String(id)}`)
      return handle
    } catch (error: unknown) {
      this.options.trace?.(`resume FAILED id=${String(id)}: ${String(error)}`)
      throw error
    }
  }

  /** Mint the Pi RPC child, build the scoped PiAgent, and publish the pair. */
  private async assembleAndPublish(
    ownerCtx: Context,
    source: 'startup' | 'resume',
    id: SessionId,
    session: Session,
    cwd: string,
    agentOptions: AgentOptions | undefined,
    signal: AbortSignal | undefined,
    setup: CreateAgentOptions['setup'],
    data: SessionData,
  ): Promise<AgentHandle> {
    ownerCtx.fiber.assertActive()
    if (signal?.aborted) throw new Error(`agent "${id}" creation aborted`)

    const requested = agentOptions
    const resolvedModel = resolvePiModel(this.options.model, requested, this.options.providerMap)
    const { provider, model: modelId, route: modelRoute, override } = resolvedModel

    // The Pi native session is the context authority. Its stable id ties the
    // DSH session to the same Pi session across DSH restarts; DSH only mirrors
    // Pi's events for its own UI and never rewrites Pi's session file.
    const piSessionId = piSessionIdFor(id)
    this.options.trace?.(`pi session id=${piSessionId}`)
    const rpc = new PiRpcClient({
      cwd,
      model: modelRoute,
      strictModel: override,
      settings: this.options.settings,
      piPath: this.options.piPath,
      sessionId: piSessionId,
      logger: this.options.logger,
    })
    const history = hasConversationHistory(session)
    const cleanupFailedStart = async (): Promise<void> => {
      await rpc.stop().catch(() => undefined)
      await data.close().catch(() => undefined)
    }
    let initialState: Awaited<ReturnType<PiRpcClient['start']>>
    try {
      initialState = await rpc.start()
    } catch (error: unknown) {
      await cleanupFailedStart()
      const reason = error instanceof Error ? error.message : String(error)
      if (history) {
        throw new Error(
          `cannot verify Pi session "${piSessionId}" for DSH session "${String(id)}": ${reason}`,
        )
      }
      throw new Error(
        `cannot start Pi session "${piSessionId}" for DSH session "${String(id)}": ${reason}`,
      )
    }
    if (history) {
      const messageCount = typeof initialState?.messageCount === 'number' ? initialState.messageCount : undefined
      if (messageCount === undefined) {
        await cleanupFailedStart()
        throw new Error(
          `cannot verify Pi session "${piSessionId}" for DSH session "${String(id)}": `
          + 'get_state failed',
        )
      }
      if (messageCount === 0) {
        await cleanupFailedStart()
        throw new Error(
          `Pi session "${piSessionId}" is empty but DSH session "${String(id)}" has history; `
          + 'refusing to attach an empty Pi context',
        )
      }
    }
    const agent = new PiAgent({
      ctx: this.registryCtx,
      session,
      logger: this.options.logger,
      agentOptions: {
        ...agentOptions,
        // Only fill route fields the caller did not provide.
        ...(provider !== '' && requested?.provider === undefined ? { provider } : {}),
        ...(modelId !== '' && requested?.model === undefined ? { model: modelId } : {}),
      },
      rpc,
      cwd,
      modelOverride: override ? modelRoute : undefined,
      providerMap: this.options.providerMap,
      idleTimeoutMs: this.options.idleTimeoutMs,
    })

    // Creation-window composition (the AgentFactory contract): flush seed data,
    // announce the Session so setup may append, await the caller's setup on the
    // agent's scoped context, invoke its synchronous commit if any, and only
    // then insert/announce the Agent — so no observer can see a partially
    // configured child world. Setup composes, it never drives. It runs inside
    // the try below so a rejection rolls the child back through the same
    // dispose path (agent, rpc child, session data).
    let detachSession: (() => void) | undefined
    let detachAgent: (() => void) | undefined
    let disposing: Promise<void> | undefined
    const dispose = (): Promise<void> => (disposing ??= (async () => {
      try {
        agent.dispose()
        await rpc.stop().catch(() => undefined)
        await data.close().catch(() => undefined)
      } finally {
        try {
          detachAgent?.()
          detachSession?.()
        } finally {
          // PiAgent.dispose() already unwinds its own scope.
        }
      }
    })())
    const unfollowOwner = ownerCtx.effect(() => () => {
      if (disposing !== undefined) return
      void dispose()
    })

    try {
      // Seed events, inherited markers, and synthetic closers never reach the
      // persistence backend's live feed; flush them before entering the store.
      await data.flush()

      detachSession = agent.ctx.sessions.enter(session)
      agent.ctx.sessions.announce(session)

      if (setup !== undefined) {
        try {
          const setupCommit = await setup(agent.ctx, agent)
          setupCommit?.commit()
        } catch (error: unknown) {
          this.options.trace?.(`setup FAILED id=${String(id)}: ${String(error)}`)
          throw error
        }
      }

      detachAgent = this.registryCtx.agents.enter(agent)
      await this.registryCtx.agents.announce(agent, source, signal)
      return { agent, dispose: () => dispose().then(() => undefined) }
    } catch (error: unknown) {
      unfollowOwner?.()
      await dispose()
      throw error
    }
  }
}
