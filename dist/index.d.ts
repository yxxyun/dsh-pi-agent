/**
 * dsh-pi-agent — DeepSeek Harness plugin that runs the Pi coding agent loop
 * inside DSH's frontend.
 *
 * Two forms:
 *
 * - **Mode-aware (default).** The plugin registers a `pi` Agent preset next to
 *   the shipped modes and wraps the native `agent-loop` factory. A session
 *   created under the `pi` mode runs on a headless `pi --mode rpc` child;
 *   every other mode (Standard, PTC, Minimal, Creator, …) keeps DSH's own
 *   loop. The native `agent-loop` row must stay enabled.
 * - **Legacy Pi-only.** With `modeAware: false` — or when the native loop row
 *   is disabled — the plugin registers the Pi factory directly, so every
 *   session runs on Pi.
 *
 * Mount in the profile patch layer (cordis.patch.yml):
 *
 * ```yaml
 * - insert:
 *     - id: pi-agent
 *       name: 'dsh-pi-agent'
 *       config:
 *         # piPath: '/absolute/path/to/pi'  # optional override
 *         cwd: '/path/to/your/project'
 *         # model: 'openkodo/deepseek-v4.1-flash-1214' # explicit Pi override
 *         # providerMap:                   # follow DSH model via in-house provider id
 *         #   dsh-openkodo: openkodo
 *         # settings:
 *         #   shellPath: 'D:/scoop/apps/niubash/current/niu.exe'
 *         # idleTimeoutMs: 300000           # 0 disables idle shutdown
 *         # presetName: 'PI 模式'            # roster label
 *         # presetId: 'pi'                  # preset identity
 *         # registerPreset: true            # add the mode to the picker
 *         # modeAware: true                 # false = Pi for every session
 * ```
 */
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
export { buildPiSessionFile } from './history.ts';
export type { BuildPiSessionFileOptions, PiMessage, PiMessageEntry, PiSessionHeader, } from './history.ts';
export { getService, installModeDispatcher, ModeAwareAgentFactory, nativeAgentFactory, registerPiPreset, } from './mode.ts';
export declare const name = "pi-agent";
export declare const inject: string[];
export interface Config {
    /** Pi executable override; defaults to the plugin's bundled Pi CLI. */
    piPath?: string;
    /** Working directory for Pi sessions. Defaults to process.cwd(). */
    cwd?: string;
    /** Explicit Pi model route (`provider/model`); wins over DSH session selection. */
    model?: string;
    /** DSH provider id -> Pi provider id map used when following DSH session models. */
    providerMap?: Record<string, string>;
    /** Overrides merged into Pi settings.json for plugin-managed Pi children. */
    settings?: Record<string, unknown>;
    /** Stop an idle Pi child after this many milliseconds; 0 disables (default 5 minutes). */
    idleTimeoutMs?: number;
    /** Protocol diagnostics; written to `<os tmpdir>/dsh-pi-agent.log`. */
    debug?: boolean;
    /** Route only the `pi` preset to Pi and keep the native loop for all other modes. Default true. */
    modeAware?: boolean;
    /** Preset id added to the agent-preset roster (default `pi`). */
    presetId?: string;
    /** Preset display name (default `PI 模式`). */
    presetName?: string;
    /** Preset description shown in the mode picker. */
    presetDescription?: string;
    /** Preset sort order (default 5). */
    presetOrder?: number;
    /** Register the preset in the picker (default true). */
    registerPreset?: boolean;
    /** Engine for sessions that name no preset (default `native`). */
    fallbackEngine?: 'pi' | 'native';
}
export declare const Config: z<Config>;
export declare function apply(ctx: Context, config: Config): void;
export { name as subagentName, inject as subagentInject, Config as SubagentConfig, apply as subagentApply, } from './subagent.ts';
export type { Config as SubagentPluginConfig } from './subagent.ts';
