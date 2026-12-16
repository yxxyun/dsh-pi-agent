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
import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { resolve } from 'node:path';
import { RpcClient } from '@earendil-works/pi-coding-agent';
import { piSpawnSpec } from "./spawn-pi.js";
import { preparePiSettingsOverlay } from "./pi-settings.js";
/** How long Pi gets to exit after stdin EOF / SIGTERM before we escalate. */
const STOP_EOF_GRACE_MS = 700;
const STOP_TERM_GRACE_MS = 1000;
const STOP_KILL_GRACE_MS = 500;
/** Startup handshake budget for the first get_state response. */
const STARTUP_TIMEOUT_MS = 15000;
/** Restart budget: at most this many failed starts within the window. */
const START_FAILURE_WINDOW_MS = 60000;
const MAX_START_FAILURES = 5;
const MAX_RESTART_BACKOFF_MS = 8000;
const activeChildren = new Set();
let exitCleanupInstalled = false;
function registerActiveChild(child) {
    activeChildren.add(child);
    if (exitCleanupInstalled)
        return;
    exitCleanupInstalled = true;
    // Last-resort cleanup for host exit paths that skip ownerCtx disposal.
    process.once('exit', () => {
        for (const active of activeChildren) {
            if (active.pid === undefined)
                continue;
            try {
                if (process.platform === 'win32') {
                    spawnSync('taskkill', ['/PID', String(active.pid), '/T', '/F'], {
                        stdio: 'ignore',
                        windowsHide: true,
                        timeout: 2000,
                    });
                }
                else {
                    active.kill('SIGKILL');
                }
            }
            catch {
                /* best effort on host exit */
            }
        }
    });
}
function unregisterActiveChild(child) {
    activeChildren.delete(child);
}
function delay(ms) {
    return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}
function withTimeout(promise, ms, message) {
    return new Promise((resolvePromise, rejectPromise) => {
        const timer = setTimeout(() => rejectPromise(new Error(message)), ms);
        promise.then((value) => {
            clearTimeout(timer);
            resolvePromise(value);
        }, (error) => {
            clearTimeout(timer);
            rejectPromise(error);
        });
    });
}
async function taskkillTree(pid) {
    return await new Promise((resolvePromise) => {
        const killer = spawn('taskkill', ['/PID', String(pid), '/T', '/F'], {
            windowsHide: true,
            stdio: 'ignore',
        });
        const timer = setTimeout(() => {
            try {
                killer.kill('SIGKILL');
            }
            catch {
                /* already gone */
            }
            resolvePromise(false);
        }, 3000);
        killer.once('error', () => {
            clearTimeout(timer);
            resolvePromise(false);
        });
        killer.once('exit', (code) => {
            clearTimeout(timer);
            resolvePromise(code === 0);
        });
    });
}
export class PiRpcClient {
    cwd;
    options;
    client;
    internals;
    events = new EventEmitter();
    logger;
    finishedChildren = new WeakSet();
    expectedExits = new WeakSet();
    proc = null;
    buffer = '';
    state = 'stopped';
    startPromise;
    stopPromise;
    currentState;
    childNeedsTreeKill = false;
    startFailures = [];
    stopRequested = false;
    preferredModel;
    constructor(options) {
        this.options = options;
        this.cwd = resolve(options.cwd);
        this.logger = options.logger;
        this.preferredModel = options.model !== undefined && options.model.trim() !== '' ? options.model.trim() : undefined;
        // The official client's protocol engine is used without its `start()`;
        // process lifecycle is injected per child so it owns send/response/event
        // handling from the very first command.
        this.client = new RpcClient();
        this.internals = this.client;
        this.internals.process = null;
        this.internals.stderr = '';
        this.internals.exitError = null;
        if (options.signal) {
            const onAbort = () => {
                void this.stop().catch((error) => {
                    this.logger?.(`[pi:stop-error] ${String(error)}`);
                });
            };
            if (options.signal.aborted) {
                // Start will refuse to spawn an already-aborted session.
            }
            else {
                options.signal.addEventListener('abort', onAbort, { once: true });
            }
        }
    }
    get pid() {
        return this.proc?.pid;
    }
    get status() {
        return this.state;
    }
    get running() {
        return this.proc !== null && this.state !== 'stopped' && this.state !== 'stopping';
    }
    /**
     * Spawn the Pi child (if needed), wait for its first `get_state` response,
     * and apply the configured model route. Concurrent calls share one attempt.
     */
    async start() {
        if (this.stopPromise !== undefined)
            await this.stopPromise;
        if (this.state === 'ready' && this.currentState !== undefined)
            return this.currentState;
        if (this.startPromise !== undefined)
            return await this.startPromise;
        const attempt = this.doStart();
        this.startPromise = attempt;
        try {
            return await attempt;
        }
        finally {
            if (this.startPromise === attempt)
                this.startPromise = undefined;
        }
    }
    /** Ensure a process is running and ready before issuing a command. */
    async ensureStarted() {
        if (this.state === 'ready')
            return;
        await this.start();
    }
    async waitRestartBudget() {
        const now = Date.now();
        this.startFailures = this.startFailures.filter((time) => now - time < START_FAILURE_WINDOW_MS);
        if (this.startFailures.length >= MAX_START_FAILURES) {
            throw new Error(`Pi process failed to start ${MAX_START_FAILURES} times within `
                + `${Math.round(START_FAILURE_WINDOW_MS / 1000)}s; refusing to retry`);
        }
        const last = this.startFailures[this.startFailures.length - 1];
        if (last === undefined)
            return;
        const backoff = Math.min(500 * 2 ** Math.max(0, this.startFailures.length - 1), MAX_RESTART_BACKOFF_MS);
        const remaining = last + backoff - Date.now();
        if (remaining > 0)
            await delay(remaining);
    }
    async doStart() {
        if (this.options.signal?.aborted)
            throw new Error('pi process creation aborted');
        this.stopRequested = false;
        await this.waitRestartBudget();
        if (this.stopRequested) {
            this.state = 'stopped';
            throw new Error('pi process start cancelled');
        }
        if (this.state === 'ready' && this.currentState !== undefined)
            return this.currentState;
        const overlay = this.options.settings === undefined
            ? undefined
            : preparePiSettingsOverlay({ overrides: this.options.settings });
        const agentDir = overlay?.agentDir;
        this.state = 'starting';
        this.currentState = undefined;
        // A stable Pi session id is owned by Pi's native session store; without
        // one (standalone tests) the child runs ephemeral.
        const args = this.options.sessionId !== undefined
            ? ['--mode', 'rpc', '--session-id', this.options.sessionId]
            : ['--mode', 'rpc', '--no-session'];
        const spec = piSpawnSpec(this.options.piPath, args);
        this.childNeedsTreeKill = process.platform === 'win32' && spec.windowsVerbatimArguments === true;
        const childEnv = { ...(spec.env ?? process.env) };
        if (agentDir !== undefined)
            childEnv.PI_CODING_AGENT_DIR = agentDir;
        let child;
        try {
            child = spawn(spec.command, spec.args, {
                cwd: this.cwd,
                env: childEnv,
                stdio: ['pipe', 'pipe', 'pipe'],
                shell: spec.shell,
                ...(spec.windowsVerbatimArguments === undefined
                    ? {}
                    : { windowsVerbatimArguments: spec.windowsVerbatimArguments }),
            });
        }
        catch (error) {
            this.state = 'stopped';
            if (!this.stopRequested)
                this.recordStartFailure();
            throw error;
        }
        this.proc = child;
        this.buffer = '';
        this.internals.process = child;
        this.internals.stderr = '';
        this.internals.exitError = null;
        registerActiveChild(child);
        this.logger?.(`[pi:start] pid=${String(child.pid)} session=${this.options.sessionId ?? 'ephemeral'}`);
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', (chunk) => {
            if (this.proc === child)
                this.onData(chunk);
        });
        child.stdout.on('end', () => {
            if (this.proc === child)
                this.flushBuffer();
        });
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', (chunk) => {
            if (this.proc === child)
                this.internals.stderr += chunk;
            this.logger?.(`[pi:stderr] ${chunk.trimEnd()}`);
        });
        child.stdin.on('error', (error) => {
            if (this.proc !== child)
                return;
            const failure = new Error(`pi process stdin error: ${String(error)}`);
            this.internals.exitError = failure;
            this.internals.rejectPendingRequests(failure);
            this.logger?.(`[pi:stdin-error] ${String(error)}`);
        });
        child.on('error', (error) => {
            this.logger?.(`[pi:error] ${String(error)}`);
            this.finishChild(child, null, null, new Error(`pi process error: ${String(error)}`));
        });
        child.on('exit', (code, signal) => {
            this.finishChild(child, code, signal);
        });
        try {
            const state = await withTimeout(this.client.getState(), STARTUP_TIMEOUT_MS, `pi startup timed out after ${STARTUP_TIMEOUT_MS}ms`);
            if (this.stopRequested || this.state !== 'starting' || this.proc !== child) {
                throw new Error('pi process start cancelled');
            }
            this.currentState = state;
            this.state = 'ready';
            this.startFailures = [];
            const route = this.preferredModel;
            if (route !== undefined) {
                const slash = route.indexOf('/');
                const provider = slash > 0 ? route.slice(0, slash) : '';
                const modelId = slash > 0 ? route.slice(slash + 1) : route;
                if (this.options.strictModel === true) {
                    await this.setModel(provider, modelId);
                }
                else {
                    void this.setModel(provider, modelId).catch((error) => {
                        this.logger?.(`[pi:model-error] set_model ${provider}/${modelId} failed: ${error instanceof Error ? error.message : String(error)}`);
                    });
                }
            }
            return state;
        }
        catch (error) {
            const cancelled = this.stopRequested;
            await this.stop().catch(() => undefined);
            if (!cancelled)
                this.recordStartFailure();
            throw error;
        }
    }
    recordStartFailure() {
        this.startFailures.push(Date.now());
    }
    finishChild(child, code, signal, spawnError) {
        if (this.finishedChildren.has(child))
            return;
        this.finishedChildren.add(child);
        unregisterActiveChild(child);
        const expected = this.expectedExits.delete(child);
        if (this.proc === child) {
            this.flushBuffer();
            this.proc = null;
            const failure = spawnError ?? new Error(`pi process exited (code=${String(code)} signal=${String(signal)})`);
            this.internals.exitError = failure;
            this.internals.rejectPendingRequests(failure);
            if (this.state !== 'stopping')
                this.state = 'stopped';
            this.logger?.(`[pi:exit] code=${String(code)} signal=${String(signal)} expected=${String(expected)}`);
            this.events.emit('exit', { code, signal, expected });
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
    waitForChildExit(child, ms) {
        if (this.finishedChildren.has(child)
            || child.exitCode !== null
            || child.signalCode !== null
            || child.pid === undefined) {
            return Promise.resolve(true);
        }
        return new Promise((resolvePromise) => {
            let settled = false;
            const finish = (exited) => {
                if (settled)
                    return;
                settled = true;
                clearTimeout(timer);
                child.off('exit', onExit);
                child.off('error', onError);
                resolvePromise(exited);
            };
            const onExit = () => finish(true);
            const onError = () => finish(true);
            const timer = setTimeout(() => finish(false), ms);
            child.once('exit', onExit);
            child.once('error', onError);
        });
    }
    /**
     * Stop the child: close stdin to request Pi's orderly shutdown, then wait,
     * then SIGTERM (or Windows tree kill for cmd.exe wrappers), then SIGKILL.
     */
    async stop() {
        this.stopRequested = true;
        if (this.stopPromise !== undefined)
            return await this.stopPromise;
        const child = this.proc;
        if (child === null) {
            if (this.state === 'starting')
                this.state = 'stopped';
            return;
        }
        this.state = 'stopping';
        this.expectedExits.add(child);
        const stopPromise = this.gracefulStop(child);
        this.stopPromise = stopPromise;
        try {
            await stopPromise;
        }
        finally {
            if (this.stopPromise === stopPromise)
                this.stopPromise = undefined;
            if (this.proc === child)
                this.proc = null;
            if (this.state === 'stopping')
                this.state = 'stopped';
        }
    }
    async gracefulStop(child) {
        this.logger?.(`[pi:stop] pid=${String(child.pid)} close-stdin`);
        try {
            if (child.stdin !== null && !child.stdin.destroyed && child.stdin.writable)
                child.stdin.end();
        }
        catch {
            /* stdin may already be gone */
        }
        if (await this.waitForChildExit(child, STOP_EOF_GRACE_MS))
            return;
        this.logger?.(`[pi:stop] pid=${String(child.pid)} SIGTERM`);
        if (this.childNeedsTreeKill && child.pid !== undefined) {
            await taskkillTree(child.pid);
        }
        else {
            try {
                child.kill('SIGTERM');
            }
            catch {
                /* already gone */
            }
        }
        if (await this.waitForChildExit(child, STOP_TERM_GRACE_MS))
            return;
        this.logger?.(`[pi:stop] pid=${String(child.pid)} SIGKILL`);
        if (this.childNeedsTreeKill && child.pid !== undefined) {
            await taskkillTree(child.pid);
        }
        else {
            try {
                child.kill('SIGKILL');
            }
            catch {
                /* already gone */
            }
        }
        await this.waitForChildExit(child, STOP_KILL_GRACE_MS);
    }
    /**
     * Send one prompt, optionally with images. Resolves once Pi accepted the
     * prompt; run completion is signalled by the `agent_settled` event.
     */
    async prompt(message, images) {
        await this.ensureStarted();
        this.logger?.(`[pi:cmd] prompt ${message.slice(0, 200)}`);
        await this.client.prompt(message, images === undefined || images.length === 0 ? undefined : images);
    }
    /** Forward a live-run steering message, images included. */
    async steer(message, images) {
        await this.ensureStarted();
        this.logger?.(`[pi:cmd] steer ${message.slice(0, 200)}`);
        await this.client.steer(message, images === undefined || images.length === 0 ? undefined : images);
    }
    /** Change the active model for the child session. */
    async setModel(provider, modelId) {
        await this.ensureStarted();
        this.logger?.(`[pi:cmd] set_model ${provider}/${modelId}`);
        await this.client.setModel(provider, modelId);
        this.preferredModel = provider !== '' ? `${provider}/${modelId}` : modelId;
    }
    /** Read current session state (used to verify resumed sessions). */
    async getState() {
        await this.ensureStarted();
        this.logger?.('[pi:cmd] get_state');
        const state = await this.client.getState();
        this.currentState = state;
        return state;
    }
    /** Abort the active run. Never spawns a process just to abort. */
    async abort() {
        if (this.state === 'starting' || (this.startPromise !== undefined && this.state !== 'ready')) {
            await this.stop();
            return;
        }
        if (this.state !== 'ready')
            return;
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
    /** Resolves when the child process exits (expected or unexpected). */
    onExit(listener) {
        this.events.on('exit', listener);
        return () => this.events.off('exit', listener);
    }
    close() {
        void this.stop().catch((error) => {
            this.logger?.(`[pi:stop-error] ${String(error)}`);
        });
    }
}
