/**
 * Host-side Pi configuration/resource manager.
 *
 * Everything is read from the user's real Pi agent directory (not the plugin's
 * settings overlay). Mutations go through the Pi SDK (settings, credentials,
 * packages) or atomic JSON writes (models.json / mcp.json / advanced settings)
 * so the UI never needs shell access and never receives stored credentials.
 */
import { spawn } from 'node:child_process';
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, renameSync, statSync, writeFileSync, } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { DefaultPackageManager, ModelRuntime, SettingsManager, } from '@earendil-works/pi-coding-agent';
import { piSpawnSpec, resolvePiExecutable } from "./spawn-pi.js";
import { THINKING_LEVELS, } from "./manager-types.js";
const SECRET_FILE_KEYS = new Set(['apiKey', 'clientSecret', 'password', 'secret', 'token', 'bearerToken', 'accessToken', 'refreshToken']);
const SECRET_CONTAINERS = new Set(['headers', 'env']);
function isPlainObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function stripBom(text) {
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
function toJson(value) {
    return `${JSON.stringify(value, null, 2)}\n`;
}
function parseJsonObject(text, label) {
    const trimmed = stripBom(text).trim();
    if (trimmed === '')
        return {};
    let parsed;
    try {
        parsed = JSON.parse(trimmed);
    }
    catch (error) {
        throw new Error(`${label} 不是合法 JSON：${error instanceof Error ? error.message : String(error)}`);
    }
    if (!isPlainObject(parsed))
        throw new Error(`${label} 必须是 JSON 对象`);
    return parsed;
}
function readTextIfExists(path) {
    try {
        return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
    }
    catch {
        return undefined;
    }
}
function readHead(path, maxBytes) {
    const fd = openSync(path, 'r');
    try {
        const stats = statSync(path);
        const size = Math.max(0, Math.min(stats.size, maxBytes));
        const buffer = Buffer.allocUnsafe(size);
        const bytes = size === 0 ? 0 : readSync(fd, buffer, 0, size, 0);
        return buffer.subarray(0, bytes).toString('utf8');
    }
    finally {
        closeSync(fd);
    }
}
function writeAtomic(path, text) {
    mkdirSync(dirname(path), { recursive: true });
    if (existsSync(path)) {
        try {
            copyFileSync(path, `${path}.bak`);
        }
        catch { /* a missing backup must not block the edit */ }
    }
    const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(temporary, text, 'utf8');
    renameSync(temporary, path);
}
function maskSecrets(value, inSecretContainer = false) {
    if (Array.isArray(value))
        return value.map(item => maskSecrets(item, inSecretContainer));
    if (!isPlainObject(value)) {
        if (inSecretContainer && typeof value === 'string' && value !== '')
            return '***';
        return value;
    }
    const out = {};
    for (const [key, child] of Object.entries(value)) {
        const container = inSecretContainer || SECRET_CONTAINERS.has(key);
        if (typeof child === 'string' && child !== '' && (container || SECRET_FILE_KEYS.has(key))) {
            out[key] = '***';
        }
        else if (isPlainObject(child) || Array.isArray(child)) {
            out[key] = maskSecrets(child, container);
        }
        else {
            out[key] = child;
        }
    }
    return out;
}
function restoreSecrets(next, old, label = '', secretContainer = false) {
    if (Array.isArray(next)) {
        return next.map((item, index) => restoreSecrets(item, Array.isArray(old) ? old[index] : undefined, `${label}[${index}]`, secretContainer));
    }
    if (!isPlainObject(next)) {
        if (next === '***') {
            if (typeof old === 'string')
                return old;
            throw new Error(`无法还原密钥占位符 ${label || '(根)'}：原配置中不存在该值，请输入实际内容`);
        }
        return next;
    }
    const oldObject = isPlainObject(old) ? old : undefined;
    const out = {};
    for (const [key, child] of Object.entries(next)) {
        const childLabel = label === '' ? key : `${label}.${key}`;
        const oldChild = oldObject?.[key];
        const container = secretContainer || SECRET_CONTAINERS.has(key);
        if (child === '***') {
            if (typeof oldChild !== 'string') {
                throw new Error(`无法还原密钥占位符 ${childLabel}：原配置中不存在该值，请输入实际内容`);
            }
            out[key] = oldChild;
        }
        else if (isPlainObject(child) || Array.isArray(child)) {
            out[key] = restoreSecrets(child, oldChild, childLabel, container);
        }
        else {
            out[key] = child;
        }
    }
    return out;
}
function mergePatch(base, patch) {
    const out = { ...base };
    for (const [key, value] of Object.entries(patch)) {
        if (value === null) {
            delete out[key];
        }
        else if (isPlainObject(value) && isPlainObject(out[key])) {
            const merged = mergePatch(out[key], value);
            if (Object.keys(merged).length === 0)
                delete out[key];
            else
                out[key] = merged;
        }
        else if (isPlainObject(value)) {
            out[key] = mergePatch({}, value);
        }
        else {
            out[key] = value;
        }
    }
    return out;
}
function validateSettingsPatch(patch) {
    const allowed = new Set([
        'defaultThinkingLevel', 'enabledModels', 'defaultTools', 'steeringMode', 'followUpMode',
        'compaction', 'retry', 'hideThinkingBlock', 'theme', 'shellPath', 'defaultProjectTrust', 'cacheWarming',
    ]);
    for (const key of Object.keys(patch)) {
        if (!allowed.has(key))
            throw new Error(`不支持通过此表单修改设置项：${key}`);
    }
    if ('defaultThinkingLevel' in patch) {
        const v = patch.defaultThinkingLevel;
        if (v !== null && !(typeof v === 'string' && THINKING_LEVELS.includes(v))) {
            throw new Error('defaultThinkingLevel 必须是 off/minimal/low/medium/high/xhigh/max 或 null');
        }
    }
    for (const key of ['enabledModels', 'defaultTools']) {
        if (key in patch) {
            const v = patch[key];
            if (v !== null && (!Array.isArray(v) || v.some(item => typeof item !== 'string'))) {
                throw new Error(`${key} 必须是字符串数组或 null`);
            }
        }
    }
    for (const key of ['steeringMode', 'followUpMode']) {
        if (key in patch && patch[key] !== null && patch[key] !== 'all' && patch[key] !== 'one-at-a-time') {
            throw new Error(`${key} 必须是 all 或 one-at-a-time`);
        }
    }
    for (const key of ['compaction', 'retry']) {
        if (key in patch) {
            const v = patch[key];
            if (v !== null && (!isPlainObject(v) || ('enabled' in v && typeof v.enabled !== 'boolean'))) {
                throw new Error(`${key} 必须是对象，enabled 必须是布尔值`);
            }
        }
    }
    if ('hideThinkingBlock' in patch && patch.hideThinkingBlock !== null && typeof patch.hideThinkingBlock !== 'boolean') {
        throw new Error('hideThinkingBlock 必须是布尔值');
    }
    for (const key of ['theme', 'shellPath']) {
        if (key in patch && patch[key] !== null && typeof patch[key] !== 'string') {
            throw new Error(`${key} 必须是字符串或 null`);
        }
    }
    if ('defaultProjectTrust' in patch) {
        const v = patch.defaultProjectTrust;
        if (v !== null && v !== 'ask' && v !== 'always' && v !== 'never') {
            throw new Error('defaultProjectTrust 必须是 ask/always/never');
        }
    }
    if ('cacheWarming' in patch) {
        const v = patch.cacheWarming;
        if (v !== null && v !== 'off' && v !== 'streaming' && v !== 'idle') {
            throw new Error('cacheWarming 必须是 off/streaming/idle');
        }
    }
}
function frontmatter(text) {
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (match === null)
        return {};
    const out = {};
    for (const line of match[1].split(/\r?\n/)) {
        const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
        if (m === null)
            continue;
        let value = m[2].trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        out[m[1]] = value;
    }
    return out;
}
function describeResource(path, kind) {
    let name = '';
    let description = '';
    try {
        if (existsSync(path) && statSync(path).isFile()) {
            const text = readHead(path, 4096);
            const fm = frontmatter(text);
            name = fm.name ?? '';
            description = fm.description ?? '';
            if (description === '' && kind === 'prompts') {
                const first = text.split(/\r?\n/).find(line => line.trim() !== '' && !line.startsWith('---') && !/^[A-Za-z0-9_-]+:\s/.test(line));
                if (first !== undefined)
                    description = first.trim().slice(0, 240);
            }
        }
    }
    catch { /* a broken resource is still listed by path */ }
    const base = basename(path);
    if (name === '') {
        if (kind === 'skills' && base.toLowerCase() === 'skill.md')
            name = basename(dirname(path));
        else
            name = base.replace(/\.(?:md|ts|js|mjs|cjs|json)$/i, '');
    }
    return { name, description };
}
function isInside(root, target) {
    const rel = relative(root, target);
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}
function samePath(a, b) {
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}
function normalizePath(path) {
    try {
        const real = realpathSync.native(path);
        return process.platform === 'win32' ? real.toLowerCase() : real;
    }
    catch {
        return process.platform === 'win32' ? path.toLowerCase() : path;
    }
}
export class PiManager {
    cwd;
    piPath;
    settingsOverrides;
    constructor(options) {
        this.cwd = resolve(options.cwd);
        this.piPath = options.piPath;
        this.settingsOverrides = { ...(options.settingsOverrides ?? {}) };
    }
    get agentDir() {
        const envDir = process.env.PI_CODING_AGENT_DIR?.trim();
        return resolve(envDir !== undefined && envDir !== '' ? envDir : join(homedir(), '.pi', 'agent'));
    }
    get runtimeRoot() {
        return resolve(process.env.DSH_PI_AGENT_RUNTIME_ROOT?.trim() || join(homedir(), '.dsh', 'pi-agent', 'runtime'));
    }
    get settingsPath() { return join(this.agentDir, 'settings.json'); }
    get modelsPath() { return join(this.agentDir, 'models.json'); }
    get authPath() { return join(this.agentDir, 'auth.json'); }
    get userMcpPath() { return join(this.agentDir, 'mcp.json'); }
    get projectMcpPath() { return join(this.cwd, '.pi', 'mcp.json'); }
    get projectSettingsPath() { return join(this.cwd, '.pi', 'settings.json'); }
    piVersion() {
        try {
            const exe = resolvePiExecutable(this.piPath);
            let dir = dirname(exe);
            for (let i = 0; i < 6; i += 1) {
                const manifestPath = join(dir, 'package.json');
                if (existsSync(manifestPath)) {
                    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
                    if (manifest.name === '@earendil-works/pi-coding-agent' && typeof manifest.version === 'string')
                        return manifest.version;
                }
                const parent = dirname(dir);
                if (parent === dir)
                    break;
                dir = parent;
            }
        }
        catch { /* version is informational */ }
        return 'unknown';
    }
    async createRuntime() {
        return ModelRuntime.create({
            authPath: this.authPath,
            modelsPath: this.modelsPath,
            allowModelNetwork: false,
        });
    }
    readMcpFile(path, label, warnings) {
        if (!existsSync(path))
            return { path, exists: false, text: '{}\n' };
        const raw = readFileSync(path, 'utf8');
        try {
            const parsed = parseJsonObject(raw, label);
            return { path, exists: true, text: toJson(maskSecrets(parsed)) };
        }
        catch (error) {
            warnings.push(`${label} 解析失败：${error instanceof Error ? error.message : String(error)}`);
            return { path, exists: true, text: '' };
        }
    }
    async read(includeAll) {
        const warnings = [];
        const agentDir = this.agentDir;
        const cwd = this.cwd;
        const settingsPath = this.settingsPath;
        const modelsPath = this.modelsPath;
        const authPath = this.authPath;
        let settingsManager;
        try {
            settingsManager = SettingsManager.create(cwd, agentDir);
        }
        catch (error) {
            warnings.push(`无法读取 Pi 设置：${error instanceof Error ? error.message : String(error)}`);
        }
        const settingsRaw = readTextIfExists(settingsPath);
        const settingsFile = {
            path: settingsPath,
            exists: settingsRaw !== undefined,
            text: settingsRaw ?? '{}\n',
        };
        let settingsData = {};
        if (settingsRaw !== undefined) {
            try {
                settingsData = parseJsonObject(settingsRaw, 'settings.json');
            }
            catch (error) {
                warnings.push(error instanceof Error ? error.message : String(error));
            }
        }
        let modelsData = {};
        if (existsSync(modelsPath)) {
            const raw = readTextIfExists(modelsPath);
            if (raw !== undefined) {
                try {
                    const parsed = parseJsonObject(raw, 'models.json');
                    modelsData = parsed;
                }
                catch (error) {
                    warnings.push(`models.json 解析失败：${error instanceof Error ? error.message : String(error)}`);
                }
            }
        }
        const customProviderIds = new Set(isPlainObject(modelsData.providers) ? Object.keys(modelsData.providers) : []);
        const modelsFile = {
            path: modelsPath,
            exists: existsSync(modelsPath),
            text: toJson(maskSecrets(modelsData)),
        };
        let runtime;
        try {
            runtime = await this.createRuntime();
            const runtimeError = runtime.getError();
            if (runtimeError !== undefined && runtimeError !== '')
                warnings.push(`模型运行时报告：${runtimeError}`);
        }
        catch (error) {
            warnings.push(`无法加载 Pi 模型：${error instanceof Error ? error.message : String(error)}`);
        }
        const defaultProvider = settingsManager?.getDefaultProvider() ?? (typeof settingsData.defaultProvider === 'string' ? settingsData.defaultProvider : null);
        const defaultModel = settingsManager?.getDefaultModel() ?? (typeof settingsData.defaultModel === 'string' ? settingsData.defaultModel : null);
        const providers = [];
        const models = [];
        let totalModelCount = 0;
        if (runtime !== undefined) {
            const allProviders = [...runtime.getProviders()].sort((a, b) => String(a.id).localeCompare(String(b.id)));
            for (const provider of allProviders) {
                const status = runtime.getProviderAuthStatus(provider.id);
                const configured = runtime.hasConfiguredAuth(provider.id)
                    || (isPlainObject(status) && status.configured === true);
                providers.push({
                    id: provider.id,
                    name: provider.name ?? provider.id,
                    configured,
                    authStatus: status,
                    modelCount: runtime.getModels(provider.id).length,
                    custom: customProviderIds.has(provider.id),
                });
            }
            totalModelCount = runtime.getAllModels().length;
            const selected = new Set(providers
                .filter(p => includeAll || p.configured || p.custom || p.id === defaultProvider)
                .map(p => p.id));
            for (const provider of allProviders) {
                if (!selected.has(provider.id))
                    continue;
                const info = providers.find(p => p.id === provider.id);
                const available = info?.configured === true;
                for (const model of runtime.getModels(provider.id)) {
                    models.push({
                        provider: provider.id,
                        id: model.id,
                        name: model.name ?? model.id,
                        contextWindow: typeof model.contextWindow === 'number' ? model.contextWindow : null,
                        maxTokens: typeof model.maxTokens === 'number' ? model.maxTokens : null,
                        reasoning: model.reasoning === true,
                        input: Array.isArray(model.input) ? [...model.input] : [],
                        available,
                        custom: customProviderIds.has(provider.id),
                    });
                }
            }
        }
        const safe = (fn, fallback) => {
            try {
                return fn();
            }
            catch {
                return fallback;
            }
        };
        const preferences = {
            defaultProvider,
            defaultModel,
            defaultThinkingLevel: settingsManager?.getDefaultThinkingLevel() ?? (typeof settingsData.defaultThinkingLevel === 'string' ? settingsData.defaultThinkingLevel : null),
            enabledModels: settingsManager ? (safe(() => settingsManager.getEnabledModels(), undefined) ?? null) : null,
            defaultTools: settingsManager ? (safe(() => settingsManager.getDefaultTools(), undefined) ?? null) : null,
            steeringMode: settingsManager ? safe(() => settingsManager.getSteeringMode(), 'one-at-a-time') : 'one-at-a-time',
            followUpMode: settingsManager ? safe(() => settingsManager.getFollowUpMode(), 'one-at-a-time') : 'one-at-a-time',
            compactionEnabled: settingsManager ? safe(() => settingsManager.getCompactionEnabled(), true) : true,
            retryEnabled: settingsManager ? safe(() => settingsManager.getRetryEnabled(), true) : true,
            hideThinkingBlock: settingsManager ? safe(() => settingsManager.getHideThinkingBlock(), false) : false,
            theme: settingsManager ? (safe(() => settingsManager.getTheme(), undefined) ?? null) : null,
            shellPath: settingsManager ? (safe(() => settingsManager.getShellPath(), undefined) ?? null) : null,
            defaultProjectTrust: settingsManager ? safe(() => settingsManager.getDefaultProjectTrust(), 'ask') : 'ask',
            cacheWarming: settingsManager ? safe(() => settingsManager.getCacheWarmingMode(), 'idle') : 'idle',
        };
        let packages = [];
        const resources = [];
        try {
            const managerSettings = settingsManager ?? SettingsManager.create(cwd, agentDir);
            const packageManager = new DefaultPackageManager({
                cwd,
                agentDir,
                settingsManager: managerSettings,
                commandOutput: 'capture',
            });
            packages = packageManager.listConfiguredPackages().map(item => ({
                source: item.source,
                scope: item.scope,
                filtered: item.filtered === true,
                installedPath: item.installedPath ?? null,
            }));
            const resolved = await packageManager.resolve(async () => 'skip');
            const kinds = ['extensions', 'skills', 'prompts', 'themes'];
            for (const kind of kinds) {
                for (const item of resolved[kind]) {
                    const meta = describeResource(item.path, kind);
                    const source = item.metadata?.source ?? '';
                    // Packaged extensions all ship an index file; show the package name
                    // instead of a row of indistinguishable "index" entries.
                    const name = kind === 'extensions' && meta.name === 'index' && source.startsWith('npm:')
                        ? source.slice('npm:'.length)
                        : meta.name;
                    resources.push({
                        kind,
                        name,
                        path: item.path,
                        enabled: item.enabled === true,
                        source,
                        scope: item.metadata?.scope ?? '',
                        origin: item.metadata?.origin ?? '',
                        description: meta.description,
                    });
                }
            }
            for (const failure of resolved.installFailures ?? []) {
                warnings.push(`包 ${failure.source} 无法安装/解析：${failure.message}`);
            }
        }
        catch (error) {
            warnings.push(`读取 Pi 包与资源失败：${error instanceof Error ? error.message : String(error)}`);
        }
        const mcp = {
            user: this.readMcpFile(this.userMcpPath, '用户 mcp.json', warnings),
            project: this.readMcpFile(this.projectMcpPath, '项目 mcp.json', warnings),
        };
        const overriddenKeys = Object.keys(this.settingsOverrides);
        const overlay = {
            enabled: overriddenKeys.length > 0,
            agentDir: overriddenKeys.length > 0 ? join(this.runtimeRoot, 'agent') : null,
            overriddenKeys,
        };
        const projectTrusted = settingsManager ? safe(() => settingsManager.isProjectTrusted(), false) : false;
        return {
            version: this.piVersion(),
            agentDir,
            cwd,
            settingsPath,
            modelsPath,
            authPath,
            overlay,
            preferences,
            settingsJson: settingsFile,
            modelsJson: modelsFile,
            mcp,
            projectTrusted,
            providers,
            models,
            totalModelCount,
            packages,
            resources,
            warnings: [...new Set(warnings)],
        };
    }
    async runPi(args, timeoutMs) {
        const spec = piSpawnSpec(this.piPath, ['--agent-dir', this.agentDir, ...args]);
        return await new Promise((resolvePromise, reject) => {
            const child = spawn(spec.command, spec.args, {
                cwd: this.cwd,
                env: { ...process.env, ...spec.env },
                shell: spec.shell,
                windowsVerbatimArguments: spec.windowsVerbatimArguments,
                stdio: ['ignore', 'pipe', 'pipe'],
            });
            let stdout = '';
            let stderr = '';
            let settled = false;
            const finish = (fn) => {
                if (settled)
                    return;
                settled = true;
                clearTimeout(timer);
                fn();
            };
            const timer = setTimeout(() => {
                try {
                    child.kill();
                }
                catch { /* already gone */ }
                finish(() => reject(new Error(`Pi 命令超时（${timeoutMs} ms）：${args.join(' ')}`)));
            }, timeoutMs);
            child.stdout?.on('data', chunk => { stdout += String(chunk); if (stdout.length > 2_000_000)
                stdout = stdout.slice(-1_000_000); });
            child.stderr?.on('data', chunk => { stderr += String(chunk); if (stderr.length > 2_000_000)
                stderr = stderr.slice(-1_000_000); });
            child.on('error', error => finish(() => reject(error)));
            child.on('close', code => finish(() => resolvePromise({ code, stdout, stderr })));
        });
    }
    async readTextFile(command) {
        if (typeof command.path !== 'string' || command.path.trim() === '')
            return { ok: false, error: '缺少文件路径' };
        if (command.path.includes('\0'))
            return { ok: false, error: '文件路径非法' };
        const target = normalizePath(resolve(command.path));
        const roots = new Set();
        roots.add(normalizePath(this.agentDir));
        roots.add(normalizePath(this.cwd));
        try {
            const sm = SettingsManager.create(this.cwd, this.agentDir);
            const pm = new DefaultPackageManager({ cwd: this.cwd, agentDir: this.agentDir, settingsManager: sm, commandOutput: 'capture' });
            for (const pkg of pm.listConfiguredPackages()) {
                if (pkg.installedPath !== undefined)
                    roots.add(normalizePath(pkg.installedPath));
            }
        }
        catch { /* allowed roots still include agentDir and cwd */ }
        if (![...roots].some(root => isInside(root, target))) {
            return { ok: false, error: '只允许读取 Pi agent 目录、当前项目或已安装包内的文件' };
        }
        let stats;
        try {
            stats = statSync(target);
        }
        catch {
            return { ok: false, error: '文件不存在或无法访问' };
        }
        if (!stats.isFile())
            return { ok: false, error: '目标不是普通文件' };
        const limit = Math.max(1024, Math.min(262144, Math.floor(command.maxBytes ?? 65536)));
        const text = readHead(target, limit);
        return { ok: true, text, truncated: stats.size > limit, message: stats.size > limit ? `内容已截断到 ${limit} 字节` : undefined };
    }
    packageManager() {
        const settingsManager = SettingsManager.create(this.cwd, this.agentDir);
        return new DefaultPackageManager({
            cwd: this.cwd,
            agentDir: this.agentDir,
            settingsManager,
            commandOutput: 'capture',
        });
    }
    async execute(command) {
        try {
            if (!isPlainObject(command) || typeof command.action !== 'string') {
                return { ok: false, error: '无效的操作命令' };
            }
            switch (command.action) {
                case 'setDefaultModel': {
                    if (typeof command.provider !== 'string' || typeof command.modelId !== 'string') {
                        return { ok: false, error: '缺少 provider 或 modelId' };
                    }
                    if (command.thinkingLevel !== undefined && !THINKING_LEVELS.includes(command.thinkingLevel)) {
                        return { ok: false, error: '无效的思考级别' };
                    }
                    const runtime = await this.createRuntime();
                    if (runtime.getModel(command.provider, command.modelId) === undefined) {
                        return { ok: false, error: `找不到模型 ${command.provider}/${command.modelId}` };
                    }
                    const settingsManager = SettingsManager.create(this.cwd, this.agentDir);
                    settingsManager.setDefaultModelAndProvider(command.provider, command.modelId);
                    if (command.thinkingLevel !== undefined)
                        settingsManager.setDefaultThinkingLevel(command.thinkingLevel);
                    await settingsManager.flush();
                    const errors = settingsManager.drainErrors();
                    if (errors.length > 0)
                        throw errors[0].error;
                    return { ok: true, message: `默认模型已设置为 ${command.provider}/${command.modelId}${command.thinkingLevel ? `（thinking: ${command.thinkingLevel}）` : ''}；新 Pi 会话生效。` };
                }
                case 'setSettings': {
                    if (!isPlainObject(command.patch))
                        return { ok: false, error: '缺少设置补丁' };
                    validateSettingsPatch(command.patch);
                    const raw = readTextIfExists(this.settingsPath);
                    const current = raw === undefined ? {} : parseJsonObject(raw, 'settings.json');
                    const merged = mergePatch(current, command.patch);
                    writeAtomic(this.settingsPath, toJson(merged));
                    return { ok: true, message: '已保存 Pi 设置；新 Pi 会话或重载 Pi 后生效。' };
                }
                case 'saveSettings': {
                    if (typeof command.text !== 'string')
                        return { ok: false, error: '缺少设置内容' };
                    const parsed = parseJsonObject(command.text, 'settings.json');
                    writeAtomic(this.settingsPath, toJson(parsed));
                    return { ok: true, message: '已保存 settings.json。' };
                }
                case 'saveModelsJson': {
                    if (typeof command.text !== 'string')
                        return { ok: false, error: '缺少 models.json 内容' };
                    const previousRaw = readTextIfExists(this.modelsPath);
                    let previous = {};
                    if (previousRaw !== undefined) {
                        try {
                            previous = parseJsonObject(previousRaw, 'models.json');
                        }
                        catch {
                            previous = {};
                        }
                    }
                    const next = parseJsonObject(command.text, 'models.json');
                    const restored = restoreSecrets(next, previous);
                    if (restored.providers !== undefined && !isPlainObject(restored.providers)) {
                        return { ok: false, error: 'models.json 的 providers 必须是对象' };
                    }
                    writeAtomic(this.modelsPath, toJson(restored));
                    let validationError;
                    try {
                        const runtime = await this.createRuntime();
                        const runtimeError = runtime.getError();
                        if (runtimeError !== undefined && runtimeError !== '')
                            validationError = runtimeError;
                    }
                    catch (error) {
                        validationError = error instanceof Error ? error.message : String(error);
                    }
                    if (validationError !== undefined) {
                        if (previousRaw === undefined) {
                            try {
                                writeFileSync(this.modelsPath, '{}\n', 'utf8');
                            }
                            catch { /* best effort */ }
                        }
                        else {
                            writeFileSync(this.modelsPath, previousRaw, 'utf8');
                        }
                        return { ok: false, error: `models.json 校验失败，已回滚：${validationError}` };
                    }
                    return { ok: true, message: '已保存 models.json；新 Pi 会话或重载模型后生效。' };
                }
                case 'setApiKey': {
                    if (typeof command.provider !== 'string' || command.provider.trim() === '')
                        return { ok: false, error: '缺少 provider' };
                    if (typeof command.apiKey !== 'string' || command.apiKey.trim() === '')
                        return { ok: false, error: 'API Key 不能为空' };
                    const runtime = await this.createRuntime();
                    let prompts = 0;
                    await runtime.login(command.provider, 'api_key', {
                        prompt: async (prompt) => {
                            prompts += 1;
                            if (prompts > 1) {
                                throw new Error(`Provider 需要额外的登录字段：${'message' in prompt && typeof prompt.message === 'string' ? prompt.message : '未知'}；请使用 pi auth login ${command.provider} 在终端完成多字段登录。`);
                            }
                            return command.apiKey;
                        },
                        notify: () => { },
                    });
                    await runtime.settleCredentialWrites();
                    return { ok: true, message: `已保存 ${command.provider} 的 API Key 到 auth.json（不在界面回显）。` };
                }
                case 'removeApiKey': {
                    if (typeof command.provider !== 'string' || command.provider.trim() === '')
                        return { ok: false, error: '缺少 provider' };
                    const runtime = await this.createRuntime();
                    await runtime.logout(command.provider);
                    await runtime.settleCredentialWrites();
                    const stillConfigured = runtime.hasConfiguredAuth(command.provider);
                    return {
                        ok: true,
                        message: stillConfigured
                            ? `已从 auth.json 移除 ${command.provider} 的凭据；该 Provider 仍由环境变量或 models.json 配置提供认证。`
                            : `已移除 ${command.provider} 在 auth.json 中的凭据。`,
                    };
                }
                case 'saveMcp': {
                    if (command.scope !== 'user' && command.scope !== 'project')
                        return { ok: false, error: 'scope 必须是 user 或 project' };
                    if (typeof command.text !== 'string')
                        return { ok: false, error: '缺少 mcp.json 内容' };
                    const target = command.scope === 'user' ? this.userMcpPath : this.projectMcpPath;
                    let previous = {};
                    if (existsSync(target)) {
                        try {
                            previous = parseJsonObject(readFileSync(target, 'utf8'), 'mcp.json');
                        }
                        catch {
                            previous = {};
                        }
                    }
                    const next = parseJsonObject(command.text, 'mcp.json');
                    const restored = restoreSecrets(next, previous);
                    if (restored.mcpServers !== undefined && !isPlainObject(restored.mcpServers)) {
                        return { ok: false, error: 'mcp.json 的 mcpServers 必须是对象' };
                    }
                    writeAtomic(target, toJson(restored));
                    return { ok: true, message: `已保存${command.scope === 'user' ? '用户' : '项目'} mcp.json。` };
                }
                case 'mcpList': {
                    const result = await this.runPi(['mcp', 'list', '--json'], 30_000);
                    const start = result.stdout.indexOf('{');
                    if (start < 0) {
                        return { ok: false, error: `pi mcp list 未返回 JSON（exit=${String(result.code)}）：${(result.stderr || result.stdout).trim().slice(-500)}` };
                    }
                    try {
                        const parsed = JSON.parse(result.stdout.slice(start));
                        return { ok: true, message: result.code === 0 ? 'MCP 检查完成。' : `MCP 检查完成，存在需要处理的问题（exit=${String(result.code)}）。`, output: parsed };
                    }
                    catch (error) {
                        return { ok: false, error: `无法解析 pi mcp list 输出：${error instanceof Error ? error.message : String(error)}` };
                    }
                }
                case 'installPackage': {
                    if (typeof command.source !== 'string' || command.source.trim() === '' || /[\r\n]/.test(command.source)) {
                        return { ok: false, error: '包来源不能为空且不能包含换行' };
                    }
                    const pm = this.packageManager();
                    await pm.installAndPersist(command.source.trim(), { local: command.local === true });
                    return { ok: true, message: `已安装并写入设置：${command.source.trim()}（${command.local === true ? '项目' : '用户'}范围）。新 Pi 会话或重载 Pi 后加载。` };
                }
                case 'removePackage': {
                    if (typeof command.source !== 'string' || command.source.trim() === '') {
                        return { ok: false, error: '包来源不能为空' };
                    }
                    const pm = this.packageManager();
                    const source = command.source.trim();
                    const local = command.local === true;
                    let removed = await pm.removeAndPersist(source, { local });
                    // Local packages are persisted relative to the Pi settings scope
                    // (agentDir for user, <cwd>/.pi for project). The SDK matches a
                    // relative removal source against the process cwd, so resolve it
                    // against the same base scope the settings use.
                    if (!removed && !/^(?:npm:|git:)/.test(source) && !isAbsolute(source)) {
                        const base = local ? join(this.cwd, '.pi') : this.agentDir;
                        removed = await pm.removeAndPersist(resolve(base, source), { local });
                    }
                    if (!removed)
                        return { ok: false, error: `配置中未找到包：${source}` };
                    return { ok: true, message: `已移除包：${source}。新 Pi 会话或重载 Pi 后生效。` };
                }
                case 'updatePackages': {
                    const pm = this.packageManager();
                    await pm.update(typeof command.source === 'string' && command.source.trim() !== '' ? command.source.trim() : undefined);
                    return { ok: true, message: 'Pi 包更新完成。' };
                }
                case 'readText': {
                    return await this.readTextFile(command);
                }
                default:
                    return { ok: false, error: `未知操作：${String(command.action)}` };
            }
        }
        catch (error) {
            return { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
    }
}
