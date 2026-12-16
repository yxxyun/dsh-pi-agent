/**
 * PiRpcClient — lifecycle adapter around the official `RpcClient` from
 * `@earendil-works/pi-coding-agent`.
 *
 * The official client owns the RPC protocol state machine: command/response
 * correlation, request ids, response timeouts, typed command methods, and event
 * dispatch. Its own `start()` hardcodes `spawn("node", [cliPath, ...])`, which
 * cannot run the plugin's bundled CLI under DSH Electron (`process.execPath` +
 * `ELECTRON_RUN_AS_NODE`) or honour a `.cmd`/exe `piPath` override on Windows.
 * This adapter therefore owns process lifecycle (lazy start, startup handshake,
 * graceful stop with timeout escalation, crash notification, restart budget,
 * and host-exit cleanup) and JSONL stdout wiring; every command and event goes
 * through the official `RpcClient`.
 */
import { type RpcSessionState } from '@earendil-works/pi-coding-agent';
/** Minimal structural types mirroring Pi's RPC events (kept local for loose event handling). */
export interface PiResponse {
    id?: string;
    type: 'response';
    command: string;
    success: boolean;
    data?: unknown;
    error?: string;
}
/** The event envelope Pi streams on stdout during a run. */
export interface PiEvent {
    type: string;
    [key: string]: unknown;
}
/**
 * One base64 image part accepted by Pi's `prompt`/`steer`/`follow_up`.
 * DSH stores images as durable attachment refs, so bytes are resolved through
 * the mounted attachment service before they reach this shape.
 */
export interface PiImageContent {
    type: 'image';
    /** Base64-encoded image bytes. */
    data: string;
    /** e.g. `image/png`, `image/jpeg`, `image/webp`, `image/gif`. */
    mimeType: string;
}
export interface PiRpcClientOptions {
    /** Pi executable override; defaults to the plugin's bundled Pi CLI. */
    piPath?: string;
    /** Working directory for the Pi agent session. */
    cwd: string;
    /** Initial model route (`provider/model`), e.g. `anthropic/claude-sonnet-4-5`. */
    model?: string;
    /** Fail startup when the requested model cannot be applied (used for explicit plugin overrides). */
    strictModel?: boolean;
    /** Pi settings.json overrides applied through a generated agent-dir. */
    settings?: Readonly<Record<string, unknown>>;
    /**
     * Stable Pi-native session id. Pi opens the existing session for this id in
     * the current directory, or creates one when absent, and owns its storage
     * and context management from then on.
     */
    sessionId?: string;
    /** Abort signal that kills the child process. */
    signal?: AbortSignal;
    /** Log sink for protocol diagnostics. */
    logger?: (line: string) => void;
}
export interface PiProcessExitInfo {
    code: number | null;
    signal: NodeJS.Signals | null;
    /** True when the exit came from this client's own stop()/close(). */
    expected: boolean;
}
type ProcessState = 'stopped' | 'starting' | 'ready' | 'stopping';
export declare class PiRpcClient {
    readonly cwd: string;
    private readonly options;
    private readonly client;
    private readonly internals;
    private readonly events;
    private readonly logger?;
    private readonly finishedChildren;
    private readonly expectedExits;
    private proc;
    private buffer;
    private state;
    private startPromise;
    private stopPromise;
    private currentState;
    private childNeedsTreeKill;
    private startFailures;
    private stopRequested;
    private preferredModel;
    constructor(options: PiRpcClientOptions);
    get pid(): number | undefined;
    get status(): ProcessState;
    get running(): boolean;
    /**
     * Spawn the Pi child (if needed), wait for its first `get_state` response,
     * and apply the configured model route. Concurrent calls share one attempt.
     */
    start(): Promise<RpcSessionState>;
    /** Ensure a process is running and ready before issuing a command. */
    ensureStarted(): Promise<void>;
    private waitRestartBudget;
    private doStart;
    private recordStartFailure;
    private finishChild;
    private onData;
    private flushBuffer;
    private handleLine;
    private waitForChildExit;
    /**
     * Stop the child: close stdin to request Pi's orderly shutdown, then wait,
     * then SIGTERM (or Windows tree kill for cmd.exe wrappers), then SIGKILL.
     */
    stop(): Promise<void>;
    private gracefulStop;
    /**
     * Send one prompt, optionally with images. Resolves once Pi accepted the
     * prompt; run completion is signalled by the `agent_settled` event.
     */
    prompt(message: string, images?: readonly PiImageContent[]): Promise<void>;
    /** Forward a live-run steering message, images included. */
    steer(message: string, images?: readonly PiImageContent[]): Promise<void>;
    /** Change the active model for the child session. */
    setModel(provider: string, modelId: string): Promise<void>;
    /** Read current session state (used to verify resumed sessions). */
    getState(): Promise<RpcSessionState>;
    /** Abort the active run. Never spawns a process just to abort. */
    abort(): Promise<void>;
    /** Subscribe to agent events. Returns an unsubscribe function. */
    onEvent(listener: (event: PiEvent) => void): () => void;
    /** Resolves when the child process exits (expected or unexpected). */
    onExit(listener: (info: PiProcessExitInfo) => void): () => void;
    close(): void;
}
export {};
