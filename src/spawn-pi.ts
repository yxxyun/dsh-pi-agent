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

import { existsSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface PiSpawnSpec {
  command: string
  args: string[]
  shell: boolean
  windowsVerbatimArguments?: boolean
  /** Extra environment for the child (currently Electron-as-Node for bundled JS). */
  env?: NodeJS.ProcessEnv
}

const PI_PACKAGE = '@earendil-works/pi-coding-agent'

/** Resolve the CLI shipped inside the plugin's Pi package. */
function bundledPiCliPath(): string {
  let entry: string
  try {
    entry = fileURLToPath(import.meta.resolve(PI_PACKAGE))
  } catch (error) {
    throw new Error(
      `cannot resolve bundled ${PI_PACKAGE}; install the plugin's dependencies (npm install) or set piPath explicitly: ${String(error)}`,
    )
  }
  const packageRoot = resolve(dirname(entry), '..')
  let manifest: { bin?: string | Record<string, string> }
  try {
    manifest = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')) as {
      bin?: string | Record<string, string>
    }
  } catch (error) {
    throw new Error(`cannot read bundled Pi manifest at ${packageRoot}: ${String(error)}`)
  }
  const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin?.pi
  if (typeof bin !== 'string' || bin === '') {
    throw new Error(`bundled ${PI_PACKAGE} manifest has no pi bin entry`)
  }
  const cliPath = isAbsolute(bin) ? bin : resolve(packageRoot, bin)
  if (!existsSync(cliPath)) {
    throw new Error(`bundled Pi CLI not found at ${cliPath}`)
  }
  return cliPath
}

/** Explicit paths win; the old default `'pi'` and empty values mean bundled CLI. */
export function resolvePiExecutable(piPath?: string): string {
  const override = piPath?.trim()
  if (override !== undefined && override !== '' && override !== 'pi') return override
  return bundledPiCliPath()
}

/** Quote one argument for cmd.exe / the Windows C runtime. */
function quoteForCmd(value: string): string {
  // Escape embedded quotes and trailing backslashes per the Windows argv rules,
  // then wrap the argument in quotes so spaces and cmd metacharacters stay one token.
  const escaped = value
    .replace(/(\\*)"/g, '$1$1\\"')
    .replace(/(\\+)$/, '$1$1')
  return `"${escaped}"`
}

/** Quote a command token only when it is not a bare executable name. */
function quoteCommandToken(value: string): string {
  return /^[A-Za-z0-9_.-]+$/.test(value) ? value : quoteForCmd(value)
}

export function piSpawnSpec(piPath: string | undefined, args: string[]): PiSpawnSpec {
  const executable = resolvePiExecutable(piPath)
  if (/\.(?:mjs|cjs|js)$/i.test(executable)) {
    return {
      command: process.execPath,
      args: [executable, ...args],
      shell: false,
      ...(process.versions.electron ? { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } } : {}),
    }
  }
  const isWindows = process.platform === 'win32'
  const isNativeExe = /\.exe$/i.test(executable)
  if (!isWindows || isNativeExe) return { command: executable, args, shell: false }

  // `.cmd`/`.bat` shims and bare names resolved through PATH (which can only
  // ever pick up `pi.cmd` on Windows) both need cmd.exe. Wrap the complete
  // inner command in one extra pair of quotes: `cmd /s /c` strips the first and
  // last quote, leaving the individual quoted tokens intact.
  const inner = [quoteCommandToken(executable), ...args.map(quoteForCmd)].join(' ')
  const commandLine = `"${inner}"`
  return {
    command: process.env.ComSpec ?? 'cmd.exe',
    args: ['/d', '/s', '/c', commandLine],
    shell: false,
    windowsVerbatimArguments: true,
  }
}
