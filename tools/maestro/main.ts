// The local Maestro test jobs. Development only; never bundled into the app, and not run on GitHub CI.
//
//   pnpm test:screens [flows]          Screen tests: .maestro/screens, assertions on testIDs and text.
//   pnpm test:visual [flows]           Visual tests: .maestro/visual, screenshots against .maestro/visual/baselines.
//   pnpm test:visual:update [flows]    Record the visual baselines again.
//
// [flows]: comma-separated prefixes of flow file names ("category-tile"); every flow when left out.
// The dev build must already be running on the device, on Metro (see "Component gallery" in CLAUDE.md).
import { spawnSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { parseArgs } from 'util'
import { MAESTRO_ENV } from '../gallery/gallery-cli'
import { isBaselineName, maestroArgs, MAESTRO_JOBS, selectFlows, type MaestroJob } from './maestro-cli'

const REPO_ROOT = path.resolve(__dirname, '../..')
const MAESTRO_DIR = path.join(REPO_ROOT, '.maestro')
const BASELINES_DIR = path.join(MAESTRO_DIR, 'visual', 'baselines')

const USAGE = `Usage:
  pnpm test:screens [flows]          Run the screen flows in .maestro/screens.
  pnpm test:visual [flows]           Compare the visual flows in .maestro/visual with their baselines.
  pnpm test:visual:update [flows]    Record the baselines of the visual flows again.

[flows] is a comma-separated list of flow name prefixes (category-tile); all flows when left out.

Options:
  -s, --serial <serial>   The device. Default: ANDROID_SERIAL, else the only device online.`

function maestroBinary(): string {
  if (process.env.MAESTRO_BIN) return process.env.MAESTRO_BIN
  const installed = path.join(os.homedir(), '.maestro', 'bin', 'maestro')
  return fs.existsSync(installed) ? installed : 'maestro'
}

function listPngs(dir: string): string[] {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.png'))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

function runMaestro(args: string[], cwd: string): number {
  const result = spawnSync(maestroBinary(), args, { cwd, stdio: 'inherit', env: { ...process.env, ...MAESTRO_ENV } })
  if (result.error) {
    console.error(`Could not run Maestro: ${result.error.message}. Install it, or set MAESTRO_BIN.`)
    return 1
  }
  return result.status ?? 1
}

function run(job: MaestroJob, filter: string | undefined, serial: string | undefined, record: boolean): number {
  const jobDir = path.join(MAESTRO_DIR, job)
  const flows = selectFlows(fs.readdirSync(jobDir), filter)
  if (!flows.length) {
    console.error(`No flow in .maestro/${job} starts with "${filter}".`)
    return 1
  }
  const device = serial ?? process.env.ANDROID_SERIAL

  if (!record) {
    console.log(`Running ${flows.join(', ')} from .maestro/${job}`)
    return runMaestro(maestroArgs({ flows, serial: device }), jobDir)
  }

  // Maestro saves takeScreenshot files under its output folder; only the baselines are copied back.
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-visual-'))
  console.log(`Recording the baselines of ${flows.join(', ')}`)
  const status = runMaestro(maestroArgs({ flows, serial: device, record: true, testOutputDir: workDir }), jobDir)

  const shots = listPngs(workDir).filter((file) => isBaselineName(path.basename(file)))
  fs.mkdirSync(BASELINES_DIR, { recursive: true })
  for (const file of shots) {
    fs.copyFileSync(file, path.join(BASELINES_DIR, path.basename(file)))
  }
  console.log(
    `\n${shots.length} baselines written to ${path.relative(REPO_ROOT, BASELINES_DIR)}. Look at each one before committing.`
  )
  if (status !== 0) {
    console.log(`Maestro failed; some baselines may be missing. Its output is in ${workDir}`)
    return status
  }
  fs.rmSync(workDir, { recursive: true, force: true })
  return 0
}

function main(argv: string[]): number {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        serial: { type: 'string', short: 's' },
        update: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${USAGE}`)
    return 2
  }

  const { positionals, values } = parsed
  const [job, filter] = positionals
  if (values.help || !MAESTRO_JOBS.includes(job as MaestroJob)) {
    console.log(USAGE)
    return values.help ? 0 : 2
  }
  if (values.update && job !== 'visual') {
    console.error('--update records visual baselines; the screen flows have none.')
    return 2
  }

  return run(job as MaestroJob, filter, values.serial, values.update ?? false)
}

process.exitCode = main(process.argv.slice(2))
