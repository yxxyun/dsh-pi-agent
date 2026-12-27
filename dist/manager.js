/**
 * Cordis wiring for the Pi management UI: one Typert-remote service plus its
 * Host descriptor registration. The same descriptors are repeated in
 * client.js because the browser module is loaded by DSH outside this build.
 */
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import { PI_MANAGER_PACKAGE, PI_MANAGER_REMOTE, } from "./manager-types.js";
import { PiManager } from "./pi-manager.js";
/** Host service exposed to the browser as `remote.piManager`. */
export class PiManagerService extends TypertRemoteService {
    manager;
    constructor(ctx, options) {
        super(ctx, 'piManager');
        this.manager = options.manager;
    }
    read() {
        return this.manager.read(false);
    }
    readAll() {
        return this.manager.read(true);
    }
    execute(input) {
        return this.manager.execute(input);
    }
}
/**
 * Register the manager and, when the Typert registry is present, publish its
 * invocation descriptors. Without the registry (headless/native-only
 * compositions) the plugin still runs; only the management RPC is absent.
 */
export function installPiManager(ctx, options) {
    const manager = new PiManager(options);
    ctx.plugin(PiManagerService, { manager });
    const inject = ctx.inject;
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
                    });
                    return registered ?? (() => { });
                }
                catch (error) {
                    const logger = scope.logger;
                    logger?.error?.(`pi-agent: not registering management remotes (${String(error)})`);
                    return () => { };
                }
            });
        });
    }
    return manager;
}
