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
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { resolve } from 'node:path';
import { RpcClient } from '@earendil-works/pi-coding-agent';
import { piSpawnSpec } from "./spawn-pi.js";
export class PiRpcClient {
    cwd;
    proc;
    client;
    internals;
    events = new EventEmitter();
    logger;
    buffer = '';
    closed = false;
    constructor(options) {
        this.cwd = resolve(options.cwd);
        this.logger = options.logger;
        // A stable Pi session id is owned by Pi's native session store; without
        // one (standalone tests) the child runs ephemeral.
        const args = options.sessionId !== undefined
            ? ['--mode', 'rpc', '--session-id', options.sessionId]
            : ['--mode', 'rpc', '--no-session'];
        const spec = piSpawnSpec(options.piPath, args);
        this.proc = spawn(spec.command, spec.args, {
            cwd: this.cwd,
            env: spec.env ?? process.env,
            stdio: ['pipe', 'pipe', 'pipe'],
            shell: spec.shell,
            ...(spec.windowsVerbatimArguments === undefined ? {} : { windowsVerbatimArguments: spec.windowsVerbatimArguments }),
        });
        // The official client's protocol engine is used without its `start()`;
        // inject our child process so it owns send/response/event handling from
        // the very first command.
        this.client = new RpcClient();
        this.internals = this.client;
        this.internals.process = this.proc;
        this.internals.stderr = '';
        this.internals.exitError = null;
        this.proc.stdout.setEncoding('utf8');
        this.proc.stdout.on('data', (chunk) => this.onData(chunk));
        this.proc.stdout.on('end', () => this.flushBuffer());
        this.proc.stderr.setEncoding('utf8');
        this.proc.stderr.on('data', (chunk) => {
            const text = chunk.trimEnd();
            this.internals.stderr += chunk;
            this.logger?.(`[pi:stderr] ${text}`);
        });
        this.proc.stdin.on('error', (error) => {
            const failure = new Error(`pi process stdin error: ${String(error)}`);
            this.internals.exitError = failure;
            this.internals.rejectPendingRequests(failure);
            this.logger?.(`[pi:stdin-error] ${String(error)}`);
        });
        this.proc.on('error', (error) => {
            const failure = new Error(`pi process error: ${String(error)}`);
            this.internals.exitError = failure;
            this.internals.rejectPendingRequests(failure);
            this.logger?.(`[pi:error] ${String(error)}`);
        });
        this.proc.on('exit', (code, signal) => {
            this.flushBuffer();
            this.closed = true;
            this.logger?.(`[pi:exit] code=${String(code)} signal=${String(signal)}`);
            const failure = new Error(`pi process exited (code=${String(code)} signal=${String(signal)})`);
            this.internals.exitError = failure;
            this.internals.rejectPendingRequests(failure);
            this.events.emit('exit', { code, signal });
        });
        if (options.signal) {
            options.signal.addEventListener('abort', () => {
                if (!this.closed)
                    this.proc.kill('SIGTERM');
            }, { once: true });
        }
        if (options.model) {
            const slash = options.model.indexOf('/');
            const provider = slash > 0 ? options.model.slice(0, slash) : '';
            const modelId = slash > 0 ? options.model.slice(slash + 1) : options.model;
            void this.setModel(provider, modelId).catch(() => undefined);
        }
    }
    onData(chunk) {
        this.buffer += chunk;
        let index;
        while ((index = this.buffer.indexOf('\n')) !== -1) {
            const line = this.buffer.slice(0, index);
            this.buffer = this.buffer.slice(index + 1);
            this.handleLine(line);
        }
    }
    flushBuffer() {
        if (this.buffer === '')
            return;
        const line = this.buffer;
        this.buffer = '';
        this.handleLine(line);
    }
    handleLine(line) {
        if (line.trim() === '')
            return;
        this.logger?.(`[pi:recv] ${line.slice(0, 200)}`);
        this.internals.handleLine(line);
    }
    /**
     * Send one prompt, optionally with images. Resolves once Pi accepted the
     * prompt; run completion is signalled by the `agent_settled` event.
     */
    async prompt(message, images) {
        this.logger?.(`[pi:cmd] prompt ${message.slice(0, 200)}`);
        await this.client.prompt(message, images === undefined || images.length === 0 ? undefined : images);
    }
    /** Forward a live-run steering message, images included. */
    async steer(message, images) {
        this.logger?.(`[pi:cmd] steer ${message.slice(0, 200)}`);
        await this.client.steer(message, images === undefined || images.length === 0 ? undefined : images);
    }
    /** Change the active model for the child session. */
    async setModel(provider, modelId) {
        this.logger?.(`[pi:cmd] set_model ${provider}/${modelId}`);
        await this.client.setModel(provider, modelId);
    }
    /** Read current session state (used to verify resumed sessions). */
    async getState() {
        this.logger?.('[pi:cmd] get_state');
        return await this.client.getState();
    }
    /** Abort the active run. */
    async abort() {
        this.logger?.('[pi:cmd] abort');
        await this.client.abort();
    }
    /** Subscribe to agent events. Returns an unsubscribe function. */
    onEvent(listener) {
        return this.client.onEvent((event) => {
            const piEvent = event;
            this.logger?.(`[pi:event] ${String(piEvent.type)}`);
            listener(piEvent);
        });
    }
    /** Resolves when the child process exits. */
    onExit(listener) {
        this.events.on('exit', listener);
        return () => this.events.off('exit', listener);
    }
    get running() {
        return !this.closed;
    }
    close() {
        if (this.closed)
            return;
        this.closed = true;
        try {
            this.proc.kill('SIGTERM');
        }
        catch {
            // already gone
        }
    }
}
