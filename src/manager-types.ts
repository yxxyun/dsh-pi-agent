/**
 * Shared shapes for the Pi management page (Host half + remote contract).
 * The browser half repeats the small descriptor list in client.js because it
 * is loaded directly by DSH's Client module loader, not through tsc.
 */

export type ThinkingLevel = 'off' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export interface PiProviderInfo {
  id: string
  name: string
  configured: boolean
  authStatus: unknown
  modelCount: number
  custom: boolean
}

export interface PiModelInfo {
  provider: string
  id: string
  name: string
  contextWindow: number | null
  maxTokens: number | null
  reasoning: boolean
  input: string[]
  available: boolean
  custom: boolean
}

export interface PiPackageInfo {
  source: string
  scope: 'user' | 'project'
  filtered: boolean
  installedPath: string | null
}

export interface PiResourceInfo {
  kind: 'extensions' | 'skills' | 'prompts' | 'themes'
  name: string
  path: string
  enabled: boolean
  source: string
  scope: string
  origin: string
  description: string
}

export interface PiFileInfo {
  path: string
  exists: boolean
  text: string
}

export interface PiMcpInfo {
  user: PiFileInfo
  project: PiFileInfo
}

export interface PiPreferences {
  defaultProvider: string | null
  defaultModel: string | null
  defaultThinkingLevel: string | null
  enabledModels: string[] | null
  defaultTools: string[] | null
  steeringMode: string
  followUpMode: string
  compactionEnabled: boolean
  retryEnabled: boolean
  hideThinkingBlock: boolean
  theme: string | null
  shellPath: string | null
  defaultProjectTrust: string
  cacheWarming: string
}

export interface PiSnapshot {
  version: string
  agentDir: string
  cwd: string
  settingsPath: string
  modelsPath: string
  authPath: string
  overlay: { enabled: boolean; agentDir: string | null; overriddenKeys: string[] }
  preferences: PiPreferences
  settingsJson: PiFileInfo
  modelsJson: PiFileInfo
  mcp: PiMcpInfo
  projectTrusted: boolean
  providers: PiProviderInfo[]
  models: PiModelInfo[]
  totalModelCount: number
  packages: PiPackageInfo[]
  resources: PiResourceInfo[]
  warnings: string[]
}

export interface PiCommandResult {
  ok: boolean
  message?: string
  error?: string
  output?: unknown
  text?: string
  truncated?: boolean
}

export type PiCommand =
  | { action: 'setDefaultModel'; provider: string; modelId: string; thinkingLevel?: ThinkingLevel }
  | { action: 'setSettings'; patch: Record<string, unknown> }
  | { action: 'saveSettings'; text: string }
  | { action: 'saveModelsJson'; text: string }
  | { action: 'setApiKey'; provider: string; apiKey: string }
  | { action: 'removeApiKey'; provider: string }
  | { action: 'saveMcp'; scope: 'user' | 'project'; text: string }
  | { action: 'mcpList' }
  | { action: 'installPackage'; source: string; local?: boolean }
  | { action: 'removePackage'; source: string; local?: boolean }
  | { action: 'updatePackages'; source?: string }
  | { action: 'readText'; path: string; maxBytes?: number }

export const THINKING_LEVELS: readonly ThinkingLevel[] = [
  'off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max',
]

const jsonParse = (value: unknown): unknown => value
const jsonCodec = {
  mode: 'strict',
  typeSymbol: 'dsh-pi-agent#Json',
  schema: { parse: jsonParse },
  create: () => ({ parse: jsonParse }),
}

export const PI_MANAGER_PACKAGE = 'dsh-pi-agent'
export const PI_MANAGER_NAMESPACE = 'piManager'

export const PI_MANAGER_REMOTE = {
  package: PI_MANAGER_PACKAGE,
  descriptors: [
    {
      id: `${PI_MANAGER_PACKAGE}#${PI_MANAGER_NAMESPACE}/read`,
      service: PI_MANAGER_NAMESPACE,
      namespace: PI_MANAGER_NAMESPACE,
      method: 'read',
      invocation: { kind: 'direct' },
      parameters: [],
      result: jsonCodec,
    },
    {
      id: `${PI_MANAGER_PACKAGE}#${PI_MANAGER_NAMESPACE}/readAll`,
      service: PI_MANAGER_NAMESPACE,
      namespace: PI_MANAGER_NAMESPACE,
      method: 'readAll',
      invocation: { kind: 'direct' },
      parameters: [],
      result: jsonCodec,
    },
    {
      id: `${PI_MANAGER_PACKAGE}#${PI_MANAGER_NAMESPACE}/execute`,
      service: PI_MANAGER_NAMESPACE,
      namespace: PI_MANAGER_NAMESPACE,
      method: 'execute',
      invocation: { kind: 'direct' },
      parameters: [{ name: 'input', wire: 'input', source: 'json', codec: jsonCodec }],
      result: jsonCodec,
    },
  ],
}
