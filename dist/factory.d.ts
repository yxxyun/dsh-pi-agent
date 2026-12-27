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
import type { Context } from '@deepseek-ai/cordis';
import type { AgentFactory, AgentHandle, AgentOptions, AgentStartRequest } from '@deepseek-ai/dsh-agent';
export interface ResolvedPiModel {
    /** Route to apply in Pi; undefined keeps Pi's restored/default model. */
    route?: string;
    /** True when the plugin's `model` config pins Pi's model. */
    override: boolean;
    /** DSH session provider before providerMap, used for agentOptions fallback. */
    provider: string;
    /** DSH session model id. */
    model: string;
}
/**
 * Resolve Pi's model route with explicit precedence:
 * plugin `model` override > DSH session provider/model (provider-mapped) > Pi default.
 */
export declare function resolvePiModel(configuredModel: string | undefined, requested: Pick<AgentOptions, 'provider' | 'model'> | undefined, providerMap: Readonly<Record<string, string>> | undefined): ResolvedPiModel;
export interface PiFactoryOptions {
    /** Pi executable override (defaults to the plugin's bundled Pi CLI). */
    piPath?: string;
    /** Working directory for Pi sessions (defaults to process.cwd()). */
    cwd: string;
    /** Explicit Pi model route (`provider/model`); overrides DSH session selection. */
    model?: string;
    /** Map DSH provider ids to Pi provider ids when forwarding DSH session models. */
    providerMap?: Readonly<Record<string, string>>;
    /** Pi settings.json overrides managed by the plugin config. */
    settings?: Readonly<Record<string, unknown>>;
    /** Stop an idle Pi child after this many milliseconds; 0 disables (default 5 minutes). */
    idleTimeoutMs?: number;
    /** Diagnostics sink; omit to keep quiet. */
    logger?: (line: string) => void;
    /** Lifecycle trace sink (apply/createAgent/resume); omit to keep quiet. */
    trace?: (line: string) => void;
}
export declare class PiAgentFactory implements AgentFactory {
    private readonly options;
    private readonly registryCtx;
    constructor(options: PiFactoryOptions, registryCtx: Context);
    /**
     * Single factory entry (DSH 0.4): create an empty Session, adopt writable
     * imported/forked data, or reopen a persisted Session.
     */
    start(ownerCtx: Context, request: AgentStartRequest): Promise<AgentHandle>;
    /**
     * Acquire the writer for a create or resume, forwarding caller and owner
     * cancellation to the data service until it hands the writer over.
     */
    private acquireSessionData;
    /** Mint the Pi RPC child, build the scoped PiAgent, and publish the pair. */
    private assembleAndPublish;
}
