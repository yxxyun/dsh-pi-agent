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

import {
  copyFileSync,
  cpSync,
  existsSync,
  linkSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export interface PiSettingsOverlayOptions {
  overrides: Readonly<Record<string, unknown>>
  /** Defaults to PI_CODING_AGENT_DIR or ~/.pi/agent. */
  sourceAgentDir?: string
  /** Defaults to DSH_PI_AGENT_RUNTIME_ROOT or ~/.dsh/pi-agent/runtime. */
  runtimeRoot?: string
}

export interface PiSettingsOverlay {
  agentDir: string
  sourceAgentDir: string
  settingsPath: string
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isToolModifier(entry: unknown): boolean {
  return typeof entry === 'string' && (entry.startsWith('+') || entry.startsWith('-'))
}

function mergeDefaultTools(base: unknown, overrides: unknown): unknown {
  if (overrides === undefined) return base
  if (
    Array.isArray(base)
    && Array.isArray(overrides)
    && overrides.every(isToolModifier)
  ) return [...base, ...overrides]
  return overrides
}

function mergeSettings(
  base: Record<string, unknown>,
  overrides: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue
    const current = merged[key]
    merged[key] = key === 'defaultTools'
      ? mergeDefaultTools(current, value)
      : isPlainObject(current) && isPlainObject(value)
        ? mergeSettings(current, value)
        : value
  }
  return merged
}

function readSettings(path: string): Record<string, unknown> {
  if (!existsSync(path)) return {}
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error: unknown) {
    throw new Error(`cannot parse Pi settings at ${path}: ${String(error)}`)
  }
  if (!isPlainObject(parsed)) {
    throw new Error(`Pi settings at ${path} must contain a JSON object`)
  }
  return parsed
}

function linkSourceEntries(sourceAgentDir: string, agentDir: string): void {
  if (!existsSync(sourceAgentDir)) return
  for (const entry of readdirSync(sourceAgentDir, { withFileTypes: true })) {
    if (entry.name === 'settings.json') continue
    const source = join(sourceAgentDir, entry.name)
    const destination = join(agentDir, entry.name)
    if (existsSync(destination)) continue
    let stats
    try {
      stats = statSync(source)
    } catch {
      continue
    }
    if (stats.isDirectory()) {
      try {
        symlinkSync(source, destination, process.platform === 'win32' ? 'junction' : 'dir')
      } catch {
        cpSync(source, destination, { recursive: true })
      }
    } else if (stats.isFile()) {
      if (process.platform !== 'win32') {
        try {
          symlinkSync(source, destination)
          continue
        } catch { /* fall through to link/copy */ }
      }
      try {
        linkSync(source, destination)
      } catch {
        copyFileSync(source, destination)
      }
    }
  }
}

/** Prepare the managed agent-dir, or undefined when there is nothing to override. */
export function preparePiSettingsOverlay(
  options: PiSettingsOverlayOptions,
): PiSettingsOverlay | undefined {
  if (Object.keys(options.overrides).length === 0) return undefined

  const envAgentDir = process.env.PI_CODING_AGENT_DIR?.trim()
  const sourceAgentDir = resolve(
    options.sourceAgentDir
      ?? (envAgentDir !== undefined && envAgentDir !== '' ? envAgentDir : join(homedir(), '.pi', 'agent')),
  )
  const runtimeRoot = resolve(
    options.runtimeRoot
      ?? (process.env.DSH_PI_AGENT_RUNTIME_ROOT?.trim()
        || join(homedir(), '.dsh', 'pi-agent', 'runtime')),
  )
  const agentDir = join(runtimeRoot, 'agent')
  mkdirSync(agentDir, { recursive: true })

  // Pi stores sessions under <agent-dir>/sessions. Materialize the source
  // directory first so the generated agent dir links to the same session store
  // and existing stable-session ids keep resolving.
  if (existsSync(sourceAgentDir)) {
    mkdirSync(join(sourceAgentDir, 'sessions'), { recursive: true })
  }
  linkSourceEntries(sourceAgentDir, agentDir)

  const base = readSettings(join(sourceAgentDir, 'settings.json'))
  const settings = mergeSettings(base, options.overrides)
  const settingsPath = join(agentDir, 'settings.json')
  const temporaryPath = `${settingsPath}.${process.pid}.tmp`
  writeFileSync(temporaryPath, `${JSON.stringify(settings, null, 2)}\n`, 'utf8')
  renameSync(temporaryPath, settingsPath)

  return { agentDir, sourceAgentDir, settingsPath }
}
