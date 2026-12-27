/**
 * PiAgent — the `Agent` DSH drives while the Pi child process owns the loop.
 *
 * Pi streams events over the RPC protocol (see `rpc-client.ts`); this class
 * translates them into the durable DSH session log (`turn/*`, `step/*`,
 * `user/message`, `assistant/message`, `tool/call`, `tool/result`) and into
 * the live agent events the frontend renders (`agent/status`,
 * `agent/assistant-stream`, `agent/inbox/*`).
 *
 * DSH 0.2.x contract notes:
 *  - an assistant settlement embeds its exact provider stream
 *    (`AssistantStreamRecord[]`); incremental output is published live through
 *    `agent/assistant-stream` frames instead of durable `assistant/chunk`
 *    events;
 *  - the agent owns an `Inbox` (durable `agent/inbox/spliced` splices) and a
 *    `Model` facade, both driver-provided;
 *  - the agent's scope key is the agent object itself.
 */
import type { Context } from '@deepseek-ai/cordis';
import { type Agent, type AgentEventDispatch, type AgentOptions, type AgentStatus, type Inbox as InboxContract, type InboxTarget, type Model, type CancelOptions } from '@deepseek-ai/dsh-agent';
import { type MessageId, type UserMessage } from '@deepseek-ai/dsh-llm';
import type { AgentCancelCause, Session, SessionId } from '@deepseek-ai/dsh-session';
import { PiRpcClient } from './rpc-client.ts';
/** Default idle window before an unused Pi child is stopped (5 minutes). */
export declare const DEFAULT_IDLE_TIMEOUT_MS: number;
export interface PiAgentOptions {
    /** Base context whose dependency API the agent's own scope inherits. */
    ctx: Context;
    session: Session;
    agentOptions: AgentOptions;
    rpc: PiRpcClient;
    /** Working directory reported on the session header. */
    cwd: string;
    /** Explicit Pi model route (`provider/model`); wins over DSH session selection. */
    modelOverride?: string;
    /** DSH provider id -> Pi provider id when forwarding DSH model selections. */
    providerMap?: Readonly<Record<string, string>>;
    /** Stop an idle Pi child after this many milliseconds; 0 disables. */
    idleTimeoutMs?: number;
    /** Diagnostics sink for image resolution and protocol notices. */
    logger?: (line: string) => void;
}
/**
 * Driver-owned inbox for the Pi loop.
 *
 * DSH 0.2.x has no reusable Inbox implementation in `dsh-agent` — the durable
 * one lives in `dsh-agent-loop` and is not exported. This is the same protocol
 * the default loop speaks: every mutation is a durable
 * `agent/inbox/spliced` event (so the `inbox` session projection and the
 * frontend's pending-message view stay correct) mirrored into local state.
 */
declare class PiInbox implements InboxContract {
    private readonly session;
    private readonly dispatch;
    private state;
    constructor(session: Session, dispatch: AgentEventDispatch);
    get nextTurn(): readonly UserMessage[];
    get nextStep(): readonly UserMessage[];
    clear(): void;
    append(target: InboxTarget, message: UserMessage): void;
    prepend(target: InboxTarget, message: UserMessage): void;
    replace(messageId: MessageId, newMessage: UserMessage): boolean;
    remove(messageId: MessageId): boolean;
    splice(target: InboxTarget, start: number, deleteCount: number, inserted: UserMessage[]): UserMessage[];
    /**
     * Remove and return the batch one step proposes: pending next-step input
     * followed by the queued turn. Claiming never reports the messages as
     * discarded — they are entering a turn, which the `claimed` event announces.
     */
    claim(target: InboxTarget, turn: number): UserMessage[];
    /** Remove and return one specific next-step message forwarded as a live steer. */
    claimNextStep(messageId: MessageId, turn: number): UserMessage | undefined;
    private locate;
    private mutate;
}
export declare class PiAgent implements Agent {
    readonly id: SessionId;
    readonly options: AgentOptions;
    readonly session: Session;
    readonly inbox: PiInbox;
    readonly ctx: Context;
    readonly model: Model;
    private readonly rpc;
    private readonly cwd;
    private readonly scope;
    private readonly dispatch;
    private readonly disposeScope;
    private readonly unwatch;
    private readonly unwatchExit;
    private readonly idleTimeoutMs;
    private readonly modelOverride;
    private readonly providerMap;
    private _status;
    private pendingIdle;
    private driver;
    private idleTimer;
    private idleStopping;
    private disposed;
    private wakeLatched;
    private promptInFlight;
    private turn;
    private step;
    private stepOpen;
    private firstAssistant;
    private aborted;
    private settleResolvers;
    private turnFailure;
    private readonly toolCallSeqs;
    private currentProvider;
    private currentModel;
    private selection;
    private attemptCounter;
    private streamRevision;
    private attempt;
    private readonly logger?;
    constructor(options: PiAgentOptions);
    get status(): AgentStatus;
    private setStatus;
    send(message: UserMessage, target: InboxTarget, wakeup: boolean): void;
    followup(message: UserMessage): void;
    steer(message: UserMessage): void;
    /** Forward one live-run steering message, images included. */
    private steerPi;
    inject(message: UserMessage): void;
    cancel(cause: AgentCancelCause, options?: CancelOptions): void;
    whenIdle(): Promise<void>;
    wake(): void;
    runMaintenance<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T>;
    private drive;
    private clearIdleTimer;
    private armIdleTimer;
    private runDriver;
    private runTurn;
    private waitSettled;
    private onPiExit;
    private openStep;
    private closeStep;
    /** One live model attempt per Pi assistant message; the frontend renders it. */
    private openAttempt;
    private onPiEvent;
    /** Tear down: stop Pi and unwind the scoped context. */
    dispose(): void;
}
/** Create a PiAgent instance plus its owning scope and session. */
export declare function createPiAgent(options: PiAgentOptions): PiAgent;
export {};
