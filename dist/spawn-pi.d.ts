/**
 * Spawning the Pi CLI.
 *
 * By default the CLI bundled with the plugin's `@earendil-works/pi-coding-agent`
 * dependency is used, so no global `pi` install is needed. An explicit
 * `piPath` (including a `.cmd` shim or absolute executable) still overrides it.
 *
 * On Windows, a bare command name or `.cmd` shim must be launched through
 * `cmd.exe /d /s /c` because Node's `spawn` cannot execute a `.cmd` directly.
 * The bundled `dist/bundle/cli.js` is launched with the current Node/Electron
 * executable instead, avoiding both `cmd.exe` and PATH lookup.
 */
export interface PiSpawnSpec {
    command: string;
    args: string[];
    shell: boolean;
    windowsVerbatimArguments?: boolean;
    /** Extra environment for the child (currently Electron-as-Node for bundled JS). */
    env?: NodeJS.ProcessEnv;
}
/** Explicit paths win; the old default `'pi'` and empty values mean bundled CLI. */
export declare function resolvePiExecutable(piPath?: string): string;
export declare function piSpawnSpec(piPath: string | undefined, args: string[]): PiSpawnSpec;
