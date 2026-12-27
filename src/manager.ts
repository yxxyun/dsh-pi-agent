/**
 * Cordis wiring for the Pi management UI: one Typert-remote service plus its
 * Host descriptor registration. The same descriptors are repeated in
 * client.js because the browser module is loaded by DSH outside this build.
 */

import type { Context } from '@deepseek-ai/cordis'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import {
  PI_MANAGER_PACKAGE,
  PI_MANAGER_REMOTE,
  type PiCommand,
  type PiCommandResult,
  type PiSnapshot,
} from './manager-types.ts'
import { PiManager, type PiManagerOptions } from './pi-manager.ts'

export interface PiManagerServiceOptions {
  manager: PiManager
}

/** Host service exposed to the browser as `remote.piManager`. */
export class PiManagerService extends TypertRemoteService {
  private readonly manager: PiManager

  constructor(ctx: Context, options: PiManagerServiceOptions) {
    super(ctx, 'piManager')
    this.manager = options.manager
  }

  read(): Promise<PiSnapshot> {
    return this.manager.read(false)
  }

  readAll(): Promise<PiSnapshot> {
    return this.manager.read(true)
  }

  execute(input: PiCommand): Promise<PiCommandResult> {
    return this.manager.execute(input)
  }
}

/**
 * Register the manager and, when the Typert registry is present, publish its
 * invocation descriptors. Without the registry (headless/native-only
 * compositions) the plugin still runs; only the management RPC is absent.
 */
export function installPiManager(ctx: Context, options: PiManagerOptions): PiManager {
  const manager = new PiManager(options)
  ctx.plugin(PiManagerService, { manager })
  const inject = (ctx as unknown as {
    inject?(deps: string[], callback: (scope: Context & { typert?: { register(input: unknown): () => void } }) => void): unknown
  }).inject
  if (typeof inject === 'function') {
    inject.call(ctx, ['typert'], (scope) => {
      scope.effect(() => {
        try {
          const registered = scope.typert?.register({
            package: PI_MANAGER_PACKAGE,
            face: 'host',
            schemas: [],
            model: { services: [], events: [], objects: [] },
            invocations: PI_MANAGER_REMOTE.descriptors,
          })
          return registered ?? (() => {})
        } catch (error: unknown) {
          const logger = (scope as unknown as { logger?: { error?: (message: string) => void } }).logger
          logger?.error?.(`pi-agent: not registering management remotes (${String(error)})`)
          return () => {}
        }
      })
    })
  }
  return manager
}
