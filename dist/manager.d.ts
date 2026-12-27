/**
 * Cordis wiring for the Pi management UI: one Typert-remote service plus its
 * Host descriptor registration. The same descriptors are repeated in
 * client.js because the browser module is loaded by DSH outside this build.
 */
import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import { type PiCommand, type PiCommandResult, type PiSnapshot } from './manager-types.ts';
import { PiManager, type PiManagerOptions } from './pi-manager.ts';
export interface PiManagerServiceOptions {
    manager: PiManager;
}
/** Host service exposed to the browser as `remote.piManager`. */
export declare class PiManagerService extends TypertRemoteService {
    private readonly manager;
    constructor(ctx: Context, options: PiManagerServiceOptions);
    read(): Promise<PiSnapshot>;
    readAll(): Promise<PiSnapshot>;
    execute(input: PiCommand): Promise<PiCommandResult>;
}
/**
 * Register the manager and, when the Typert registry is present, publish its
 * invocation descriptors. Without the registry (headless/native-only
 * compositions) the plugin still runs; only the management RPC is absent.
 */
export declare function installPiManager(ctx: Context, options: PiManagerOptions): PiManager;
