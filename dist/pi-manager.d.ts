/**
 * Host-side Pi configuration/resource manager.
 *
 * Everything is read from the user's real Pi agent directory (not the plugin's
 * settings overlay). Mutations go through the Pi SDK (settings, credentials,
 * packages) or atomic JSON writes (models.json / mcp.json / advanced settings)
 * so the UI never needs shell access and never receives stored credentials.
 */
import { type PiCommand, type PiCommandResult, type PiSnapshot } from './manager-types.ts';
export interface PiManagerOptions {
    cwd: string;
    piPath?: string;
    /** Plugin `settings` overrides merged into the managed overlay settings.json. */
    settingsOverrides?: Readonly<Record<string, unknown>>;
}
export declare class PiManager {
    private readonly cwd;
    private readonly piPath?;
    private readonly settingsOverrides;
    constructor(options: PiManagerOptions);
    get agentDir(): string;
    get runtimeRoot(): string;
    private get settingsPath();
    private get modelsPath();
    private get authPath();
    private get userMcpPath();
    private get projectMcpPath();
    private get projectSettingsPath();
    private piVersion;
    private createRuntime;
    private readMcpFile;
    read(includeAll: boolean): Promise<PiSnapshot>;
    private runPi;
    private readTextFile;
    private packageManager;
    execute(command: PiCommand): Promise<PiCommandResult>;
}
