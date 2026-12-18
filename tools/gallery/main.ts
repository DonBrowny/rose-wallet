// Device tools for the component gallery. Development only; never bundled into the app.
//
//   pnpm gallery:open <storyId> [theme] [-s <serial>] [--port <metroPort>]
//   pnpm gallery:shots <filter> [outDir] [-s <serial>] [--port <metroPort>] [--themes light,dark]
//   pnpm gallery:stories [filter]
//
// The dev build must already be running on the device, on Metro at --port (default 8081). See "Component
// gallery" in CLAUDE.md.
import { execFileSync, spawnSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { parseArgs } from 'util'
import {
  APP_ID,
  chooseSerial,
  deepLinkAdbArgs,
  devClientUrl,
  deviceShellQuote,
  filterStoryIds,
  galleryUrl,
  MAESTRO_ENV,
  onlineSerials,
  parsePort,
  parseThemes,
  screenshotName,
  shotsFlow,
  shotsFor,
  type StoryEntry,
} from './gallery-cli'

const REPO_ROOT = path.resolve(__dirname, '../..')
const STORYBOOK_CONFIG = path.join(REPO_ROOT, '.rnstorybook')
const OPEN_STORY_FLOW = path.join(REPO_ROOT, '.maestro', 'open-story.yaml')

const USAGE = `Usage:
  pnpm gallery:open <storyId> [theme]    Open a story, and optionally a theme, in the gallery on the device.
  pnpm gallery:shots <filter> [outDir]   Screenshot every story whose ID starts with <filter> (comma-separated
                                         prefixes, or "all") in every theme, with Maestro. outDir defaults to a
                                         new folder in the OS temp folder.
  pnpm gallery:stories [filter]          List story IDs.

Options:
  -s, --serial <serial>   The device. Default: ANDROID_SERIAL, else the only device online.
  --port <port>           The Metro port the dev build runs on. Default 8081.
  --themes <a,b>          gallery:shots only: the themes to shoot. Default: light,dark,extraDark.`

// pnpm runs scripts from the repository root; paths the user types are relative to where they typed them
function userPath(value: string): string {
  return path.resolve(process.env.INIT_CWD ?? process.cwd(), value)
}

function adb(serial: string, args: string[]): string {
  return execFileSync('adb', ['-s', serial, ...args], { encoding: 'utf8' })
}

function resolveSerial(requested: string | undefined): string {
  const devices = execFileSync('adb', ['devices'], { encoding: 'utf8' })
  return chooseSerial(requested ?? process.env.ANDROID_SERIAL, onlineSerials(devices))
}

async function metroIsRunning(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://localhost:${port}/status`, { signal: AbortSignal.timeout(3000) })
    return (await response.text()).includes('packager-status:running')
  } catch {
    return false
  }
}

function appIsRunning(serial: string): boolean {
  return spawnSync('adb', ['-s', serial, 'shell', 'pidof', APP_ID], { encoding: 'utf8' }).status === 0
}

/** Checks that the dev build can reach Metro, and maps the port onto the device. Throws with what to do. */
async function prepareDevice(serial: string, port: number) {
  if (!(await metroIsRunning(port))) {
    throw new Error(`Metro is not running on port ${port}. Start it: npx expo start --dev-client --port ${port}`)
  }

  adb(serial, ['reverse', `tcp:${port}`, `tcp:${port}`])

  if (!appIsRunning(serial)) {
    throw new Error(
      [
        `${APP_ID} is not running on ${serial}. Start the dev build on Metro, then wait 60 to 90 s for the bundle:`,
        `  adb -s ${serial} shell am start -a android.intent.action.VIEW -d ${deviceShellQuote(devClientUrl(port))} ${APP_ID}`,
      ].join('\n')
    )
  }
}

async function loadStoryEntries(): Promise<StoryEntry[]> {
  // Storybook's Node tools send usage telemetry unless they are told not to.
  process.env.STORYBOOK_DISABLE_TELEMETRY ??= 'true'
  const { buildIndex } = await import('@storybook/react-native/node')
  const index = await buildIndex({ configPath: STORYBOOK_CONFIG })

  return Object.values(index.entries)
}

function maestroBinary(): string {
  if (process.env.MAESTRO_BIN) {
    return process.env.MAESTRO_BIN
  }
  const installed = path.join(os.homedir(), '.maestro', 'bin', 'maestro')
  return fs.existsSync(installed) ? installed : 'maestro'
}

function listPngs(dir: string): string[] {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.png'))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

async function runOpen(positionals: string[], serialOption: string | undefined, port: number): Promise<number> {
  const [storyId, theme] = positionals
  if (!storyId) {
    console.error(USAGE)
    return 2
  }

  const serial = resolveSerial(serialOption)
  await prepareDevice(serial, port)

  const url = galleryUrl(storyId, theme)
  adb(serial, deepLinkAdbArgs(url))
  console.log(`Opened ${url} on ${serial}`)
  return 0
}

async function runShots(
  positionals: string[],
  serialOption: string | undefined,
  port: number,
  themesOption: string | undefined
): Promise<number> {
  const [filter, outDirArg] = positionals
  if (!filter) {
    console.error(USAGE)
    return 2
  }

  const themes = parseThemes(themesOption)
  const storyIds = filterStoryIds(await loadStoryEntries(), filter)
  if (!storyIds.length) {
    console.error(`No story ID starts with "${filter}". List them with: pnpm gallery:stories`)
    return 1
  }

  const outDir = outDirArg
    ? userPath(outDirArg)
    : path.join(os.tmpdir(), 'rose-wallet-gallery-shots', new Date().toISOString().replace(/[:.]/g, '-'))
  if (!path.relative(REPO_ROOT, outDir).startsWith('..')) {
    console.error(`Screenshots stay out of the repository. Choose a folder outside ${REPO_ROOT}.`)
    return 2
  }

  const serial = resolveSerial(serialOption)
  await prepareDevice(serial, port)

  // Maestro's own files (the generated flow, logs, raw screenshots) go to a work folder; only the PNGs to outDir.
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-gallery-maestro-'))
  fs.copyFileSync(OPEN_STORY_FLOW, path.join(workDir, 'open-story.yaml'))
  const shots = shotsFor(storyIds, themes)
  const flowFile = path.join(workDir, 'shots.yaml')
  fs.writeFileSync(flowFile, shotsFlow(shots, 'open-story.yaml'))

  console.log(`${storyIds.length} stories × ${themes.length} themes = ${shots.length} screenshots on ${serial}`)
  const maestro = spawnSync(
    maestroBinary(),
    ['--device', serial, 'test', '--test-output-dir', path.join(workDir, 'output'), flowFile],
    { cwd: workDir, stdio: 'inherit', env: { ...process.env, ...MAESTRO_ENV } }
  )
  if (maestro.error) {
    console.error(`Could not run Maestro: ${maestro.error.message}. Install it, or set MAESTRO_BIN.`)
    return 1
  }

  // Maestro 2.14 saves them as <output>/<run time>/<flow name>/takeScreenshot/<name>.png, next to its own failure
  // screenshots. Search the whole work folder by name, so a change of layout in another version still works.
  fs.mkdirSync(outDir, { recursive: true })
  const taken = new Map(listPngs(workDir).map((file) => [path.basename(file, '.png'), file]))
  const missing: string[] = []
  for (const { storyId, theme } of shots) {
    const name = screenshotName(storyId, theme)
    const file = taken.get(name)
    if (file) {
      fs.copyFileSync(file, path.join(outDir, `${name}.png`))
    } else {
      missing.push(name)
    }
  }

  console.log(`\n${shots.length - missing.length} of ${shots.length} screenshots in ${outDir}`)
  if (missing.length) {
    console.log(`Missing (the story did not render in time; see ${workDir}):\n  ${missing.join('\n  ')}`)
    return 1
  }

  fs.rmSync(workDir, { recursive: true, force: true })
  return 0
}

async function runStories(positionals: string[]): Promise<number> {
  const ids = filterStoryIds(await loadStoryEntries(), positionals[0] ?? 'all')
  console.log(ids.join('\n'))
  return 0
}

async function main(argv: string[]): Promise<number> {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        serial: { type: 'string', short: 's' },
        port: { type: 'string' },
        themes: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${USAGE}`)
    return 2
  }

  const { positionals, values } = parsed
  const [command, ...rest] = positionals
  if (values.help || !command) {
    console.log(USAGE)
    return values.help ? 0 : 2
  }

  const port = parsePort(values.port)
  switch (command) {
    case 'open':
      return runOpen(rest, values.serial, port)
    case 'shots':
      return runShots(rest, values.serial, port, values.themes)
    case 'stories':
      return runStories(rest)
    default:
      console.error(`Unknown command "${command}".\n\n${USAGE}`)
      return 2
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code
  },
  (error: Error) => {
    console.error(error.message)
    process.exitCode = 1
  }
)
