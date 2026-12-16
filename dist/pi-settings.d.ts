/**
 * Pi settings overlay.
 *
 * DSH owns a subset of Pi's settings (shell, tools, thinking, compaction, …)
 * through the plugin config while Pi keeps its credentials, model catalog,
 * sessions, and installed packages in its normal agent directory. We satisfy
 * both by launching Pi with a small generated `agent-dir`: its `settings.json`
 * is the user's settings merged with the plugin overrides, and every other
 * entry links back to the real Pi agent directory.
 */
export interface PiSettingsOverlayOptions {
    overrides: Readonly<Record<string, unknown>>;
    /** Defaults to PI_CODING_AGENT_DIR or ~/.pi/agent. */
    sourceAgentDir?: string;
    /** Defaults to DSH_PI_AGENT_RUNTIME_ROOT or ~/.dsh/pi-agent/runtime. */
    runtimeRoot?: string;
}
export interface PiSettingsOverlay {
    agentDir: string;
    sourceAgentDir: string;
    settingsPath: string;
}
/** Prepare the managed agent-dir, or undefined when there is nothing to override. */
export declare function preparePiSettingsOverlay(options: PiSettingsOverlayOptions): PiSettingsOverlay | undefined;
