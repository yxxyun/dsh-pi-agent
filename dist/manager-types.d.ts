/**
 * Shared shapes for the Pi management page (Host half + remote contract).
 * The browser half repeats the small descriptor list in client.js because it
 * is loaded directly by DSH's Client module loader, not through tsc.
 */
export type ThinkingLevel = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export interface PiProviderInfo {
    id: string;
    name: string;
    configured: boolean;
    authStatus: unknown;
    modelCount: number;
    custom: boolean;
}
export interface PiModelInfo {
    provider: string;
    id: string;
    name: string;
    contextWindow: number | null;
    maxTokens: number | null;
    reasoning: boolean;
    input: string[];
    available: boolean;
    custom: boolean;
}
export interface PiPackageInfo {
    source: string;
    scope: 'user' | 'project';
    filtered: boolean;
    installedPath: string | null;
}
export interface PiResourceInfo {
    kind: 'extensions' | 'skills' | 'prompts' | 'themes';
    name: string;
    path: string;
    enabled: boolean;
    source: string;
    scope: string;
    origin: string;
    description: string;
}
export interface PiFileInfo {
    path: string;
    exists: boolean;
    text: string;
}
export interface PiMcpInfo {
    user: PiFileInfo;
    project: PiFileInfo;
}
export interface PiPreferences {
    defaultProvider: string | null;
    defaultModel: string | null;
    defaultThinkingLevel: string | null;
    enabledModels: string[] | null;
    defaultTools: string[] | null;
    steeringMode: string;
    followUpMode: string;
    compactionEnabled: boolean;
    retryEnabled: boolean;
    hideThinkingBlock: boolean;
    theme: string | null;
    shellPath: string | null;
    defaultProjectTrust: string;
    cacheWarming: string;
}
export interface PiSnapshot {
    version: string;
    agentDir: string;
    cwd: string;
    settingsPath: string;
    modelsPath: string;
    authPath: string;
    overlay: {
        enabled: boolean;
        agentDir: string | null;
        overriddenKeys: string[];
    };
    preferences: PiPreferences;
    settingsJson: PiFileInfo;
    modelsJson: PiFileInfo;
    mcp: PiMcpInfo;
    projectTrusted: boolean;
    providers: PiProviderInfo[];
    models: PiModelInfo[];
    totalModelCount: number;
    packages: PiPackageInfo[];
    resources: PiResourceInfo[];
    warnings: string[];
}
export interface PiCommandResult {
    ok: boolean;
    message?: string;
    error?: string;
    output?: unknown;
    text?: string;
    truncated?: boolean;
}
export type PiCommand = {
    action: 'setDefaultModel';
    provider: string;
    modelId: string;
    thinkingLevel?: ThinkingLevel;
} | {
    action: 'setSettings';
    patch: Record<string, unknown>;
} | {
    action: 'saveSettings';
    text: string;
} | {
    action: 'saveModelsJson';
    text: string;
} | {
    action: 'setApiKey';
    provider: string;
    apiKey: string;
} | {
    action: 'removeApiKey';
    provider: string;
} | {
    action: 'saveMcp';
    scope: 'user' | 'project';
    text: string;
} | {
    action: 'mcpList';
} | {
    action: 'installPackage';
    source: string;
    local?: boolean;
} | {
    action: 'removePackage';
    source: string;
    local?: boolean;
} | {
    action: 'updatePackages';
    source?: string;
} | {
    action: 'readText';
    path: string;
    maxBytes?: number;
};
export declare const THINKING_LEVELS: readonly ThinkingLevel[];
export declare const PI_MANAGER_PACKAGE = "dsh-pi-agent";
export declare const PI_MANAGER_NAMESPACE = "piManager";
export declare const PI_MANAGER_REMOTE: {
    package: string;
    descriptors: {
        id: string;
        service: string;
        namespace: string;
        method: string;
        invocation: {
            kind: string;
        };
        parameters: {
            name: string;
            wire: string;
            source: string;
            codec: {
                mode: string;
                typeSymbol: string;
                schema: {
                    parse: (value: unknown) => unknown;
                };
                create: () => {
                    parse: (value: unknown) => unknown;
                };
            };
        }[];
        result: {
            mode: string;
            typeSymbol: string;
            schema: {
                parse: (value: unknown) => unknown;
            };
            create: () => {
                parse: (value: unknown) => unknown;
            };
        };
    }[];
};
