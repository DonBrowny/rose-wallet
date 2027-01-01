// The local Maestro test jobs. Development only; never bundled into the app, and not run on GitHub CI.
//
//   pnpm test:screens [flows]          Screen tests: .maestro/screens, assertions on testIDs and text.
//   pnpm test:visual [flows]           Visual tests: .maestro/visual, screenshots against .maestro/visual/baselines.
//   pnpm test:visual:update [flows]    Record the visual baselines again.
//
// [flows]: comma-separated prefixes of flow file names ("category-tile"); every flow when left out.
// --changed: of those, only the flows a change touches (changed/select-changed.ts); --list prints them and runs none.
// The dev build must already be running on the device, on Metro (see "Component gallery" in CLAUDE.md).
// The visual jobs stop before anything else when the status bar has another height than the baselines, and recording
// stops again before a baseline is replaced (status-bar.ts).
// A screen flow with a `# seed: <name>` line runs on that seed: it is loaded first (see "Seed data" in CLAUDE.md).
// One with a `# files: <folder>` line gets the files of .maestro/files/<folder> in the device's Downloads first.
// One with a `# sms: <name>` line gets the messages of .maestro/sms/<name>.json sent to the emulator first;
// with `while-open` after the name, the flow has them sent itself, while the app is open.
// One with a `# share: <file>` line can share that image of .maestro/files/screenshots with Rose, as another app would.
// One with a `# device:` or `# then:` line gets those settings of the emulator, which are put back after it.
// One with a `# keyboard: free` line fails when the keyboard app still holds a text field at its end (keyboard-session.ts).
import { spawn } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { parseArgs } from 'util'
import { cleaningUp, stopOnSignals } from '../device-data/clean-up'
import {
  appPid,
  deviceShell,
  emulatorShell,
  loadSeed,
  pushFiles,
  requireMetro,
  resolveSerial,
  sendSms,
  stopApp,
  type TestSms,
} from '../device-data/device'
import {
  settingsForStage,
  withDeviceSettingsRestored,
  writeDeviceSettings,
  type DeviceSettingName,
} from '../device-data/device-settings'
import { findSeed } from '../device-data/seeds'
import { MAESTRO_ENV, parsePort } from '../gallery/gallery-cli'
import { changedFiles, DEFAULT_BASE, readRepository } from './changed/changed-files'
import { selectChanged } from './changed/select-changed'
import { selectionLines } from './changed/selection-lines'
import { memoryWarning } from './emulator-memory'
import { flowKeyboardFree, keyboardLineProblem, keyboardStatus } from './keyboard-session'
import {
  deviceLineProblem,
  flowChangesSeed,
  flowDevice,
  flowFiles,
  flowSeed,
  flowShare,
  flowSms,
  flowThen,
  groupFlowsBySeed,
  isBaselineName,
  maestroArgs,
  MAESTRO_JOBS,
  rerunCommand,
  selectFlows,
  shareLineProblem,
  smsLineProblem,
  type FlowGroup,
  type MaestroJob,
  type MaestroRun,
} from './maestro-cli'
import { failedFlows, flowTitle } from './run-result'
import { shareHandler } from './share-image'
import { startShareServer } from './share-server'
import { startSmsServer } from './sms-server'
import { requireBaselineStatusBar } from './status-bar'

const REPO_ROOT = path.resolve(__dirname, '../..')
const MAESTRO_DIR = path.join(REPO_ROOT, '.maestro')
const SCREENSHOTS_DIR = path.join(MAESTRO_DIR, 'files', 'screenshots')
const BASELINES_DIR = path.join(MAESTRO_DIR, 'visual', 'baselines')

const USAGE = `Usage:
  pnpm test:screens [flows]          Run the screen flows in .maestro/screens.
  pnpm test:visual [flows]           Compare the visual flows in .maestro/visual with their baselines.
  pnpm test:visual:update [flows]    Record the baselines of the visual flows again.

[flows] is a comma-separated list of flow name prefixes (category-tile); all flows when left out. A whole file name
(home.yaml) is that flow alone. Give all flows in one command: it is much faster than a command for each.

A screen flow with a "# seed: <name>" line runs on that seed, loaded first: this replaces the app's data.
One with a "# files: <folder>" line gets the files of .maestro/files/<folder> in the device's Downloads first.
One with a "# sms: <name>" line gets the messages of .maestro/sms/<name>.json sent to the emulator first;
with "while-open" after the name, the flow has them sent itself, while the app is open.
One with a "# share: <file>" line can share that image of .maestro/files/screenshots with Rose, as another app would.
One with a "# device: night=yes nav=threebutton" line gets those settings of the emulator, put back after it. A
"# then: font=1.3 _second.yaml" line changes more once the flow has passed, then runs the second flow.
One with a "# keyboard: free" line fails when the keyboard app still holds a text field at its end.

Options:
  --changed               Only the flows a change touches: what differs from where this branch left --base, committed or
                          not. With [flows] as well, only those of them.
  --base <ref>            --changed only: the branch or commit to compare with. Default ${DEFAULT_BASE}, as last fetched.
  --list                  Print the flows, and with --changed why, and run nothing. Needs no device.
  -s, --serial <serial>   The device. Default: ANDROID_SERIAL, else the only device online.
  --port <port>           The Metro port the dev build runs on, for loading seeds and restarting the app.
                          Default 8081.`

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

/** Not spawnSync: while Maestro runs, a flow may ask for its messages (sms-server.ts). Ends with this process. */
function runMaestro(args: string[], cwd: string): Promise<number> {
  const child = spawn(maestroBinary(), args, { cwd, stdio: 'inherit', env: { ...process.env, ...MAESTRO_ENV } })
  const ended = new Promise<number>((resolve) => {
    child.on('error', (error) => {
      console.error(`Could not run Maestro: ${error.message}. Install it, or set MAESTRO_BIN.`)
      resolve(1)
    })
    child.on('close', (code) => resolve(code ?? 1))
  })
  return cleaningUp(
    () => child.kill(),
    () => ended
  )
}

function readSmsSet(name: string): TestSms[] {
  return JSON.parse(fs.readFileSync(path.join(MAESTRO_DIR, 'sms', `${name}.json`), 'utf8'))
}

const outputName = (flows: readonly string[]) =>
  `${path.basename(flows[0], '.yaml')}${flows.length === 1 ? '' : '-and-more'}`

/** Which of a job's flows failed in one Maestro run that did not end well. */
function failedOf(jobDir: string, flows: readonly string[], outputDir: string): string[] {
  const titled = flows.map((file) => ({
    file,
    title: flowTitle(file, fs.readFileSync(path.join(jobDir, file), 'utf8')),
  }))
  return failedFlows(titled, outputDir)
}

/**
 * One Maestro run, in a folder of its own under `outputDir`, named after its flow or its seed. Maestro also starts in
 * that folder, so nothing a flow saves can land in the repository.
 */
function runScreenFlows(
  jobDir: string,
  flows: string[],
  outputDir: string,
  options: Pick<MaestroRun, 'serial' | 'port' | 'smsUrl' | 'shareUrl'>
): Promise<number> {
  const testOutputDir = path.join(outputDir, outputName(flows))
  fs.mkdirSync(testOutputDir)
  const files = flows.map((flow) => path.join(jobDir, flow))
  return runMaestro(maestroArgs({ flows: files, testOutputDir, ...options }), testOutputDir)
}

/** One group of flows: the phone's settings, the messages, the seed, the flows, and what comes after a flow. */
async function runGroup(
  jobDir: string,
  group: FlowGroup,
  headers: string[],
  outputDir: string,
  serial: string | undefined,
  port: number
): Promise<number> {
  let device = serial
  const makeSettings = (stage: Parameters<typeof settingsForStage>[1]) => {
    for (const settings of headers.map((content) => settingsForStage(flowDevice(content), stage))) {
      if (Object.keys(settings).length) writeDeviceSettings(emulatorShell(resolveSerial(serial)), settings)
    }
  }
  makeSettings('before-seed')
  const sms = headers.flatMap((content) => flowSms(content) ?? [])
  const early = sms.filter(({ whileOpen }) => !whileOpen)
  if (early.length) {
    device = resolveSerial(serial)
    // The app is closed while they arrive, and the flow's first scan reads them all. With the app open, a read could
    // end while Android was still storing one, and it would come only with the read after that. The app used to
    // miss it for good (#183): sms-late-messages.yaml has its messages sent while the app is open.
    stopApp(device)
    for (const { set } of early) {
      const messages = readSmsSet(set)
      await sendSms(device, messages)
      console.log(`Sent ${messages.length} messages (${set}) to ${device}`)
    }
  }
  if (group.seed) {
    device = resolveSerial(serial)
    console.log(`\nLoading the ${group.seed} seed for ${group.flows.join(', ')}`)
    const { expectation } = await loadSeed(findSeed(group.seed), { serial: device, port })
    if (expectation?.skip) {
      console.log(`SKIPPED ${group.flows.join(', ')}: ${expectation.skip}`)
      return 0
    }
  }
  makeSettings('after-seed')
  console.log(`Running ${group.flows.join(', ')} from .maestro/screens`)
  // A flow with such messages runs alone (smsLineProblem).
  const live = sms.find(({ whileOpen }) => whileOpen)
  const server =
    live && (await startSmsServer(readSmsSet(live.set), (message) => sendSms(resolveSerial(serial), [message])))
  // So does one that shares (shareLineProblem).
  const sharing =
    group.seed && headers.some((content) => flowShare(content).length)
      ? shareHandler({ serial: resolveSerial(serial), imagesDir: SCREENSHOTS_DIR, seed: findSeed(group.seed) })
      : undefined
  const shareServer = sharing && (await startShareServer(sharing.answer))
  const flowStatus = await cleaningUp(
    () => {
      server?.close()
      shareServer?.close()
      sharing?.cleanUp()
    },
    () =>
      runScreenFlows(jobDir, group.flows, outputDir, {
        serial: device,
        port,
        smsUrl: server?.url,
        shareUrl: shareServer?.url,
      })
  )
  // A flow with this line runs alone (keyboardLineProblem).
  const isKeyboardRead = flowStatus === 0 && headers.some(flowKeyboardFree)
  const status = isKeyboardRead ? keyboardStatus(deviceShell(resolveSerial(serial)), group.flows[0]) : flowStatus
  const then = headers.map(flowThen).find(Boolean)
  return status === 0 && then ? runThen(jobDir, then, outputDir, resolveSerial(serial), port) : status
}

/** The second flow of a `# then:` line, after its settings, on the app as the first flow left it. */
async function runThen(
  jobDir: string,
  { settings, flow }: NonNullable<ReturnType<typeof flowThen>>,
  outputDir: string,
  serial: string,
  port: number
): Promise<number> {
  const pid = appPid(serial)
  writeDeviceSettings(emulatorShell(serial), settings)
  const isEndMeant = settings.app === 'ended'
  if (isEndMeant && appPid(serial) === pid) {
    console.error(`${flow} would prove nothing: Android did not end the app's process.`)
    return 1
  }
  console.log(`Running ${flow} next`)
  const status = await runScreenFlows(jobDir, [flow], outputDir, { serial, port })
  if (isEndMeant || (pid && appPid(serial) === pid)) return status
  console.error(`${flow} proves nothing: the app's process ended while it was in the background.`)
  return status || 1
}

/** One line to paste, so that nobody runs every flow again for the few that failed. */
function printRerun(options: Parameters<typeof rerunCommand>[0], total: number, notRun = 0): void {
  const { flows } = options
  if (!flows.length) return
  const failed = `${flows.length - notRun} of ${total} flows failed`
  console.log(
    `\n${failed}${notRun ? `, and ${notRun} did not run` : ''}. To run only those again:\n  ${rerunCommand(options)}`
  )
}

/** Screen flows: the ones on the app's own data in one run, then each seed's flows after loading the seed. */
async function runScreens(jobDir: string, flows: string[], serial: string | undefined, port: number) {
  const contents = flows.map((name) => ({ name, content: fs.readFileSync(path.join(jobDir, name), 'utf8') }))
  const problems = contents.flatMap(({ name, content }) =>
    [smsLineProblem, shareLineProblem, deviceLineProblem, keyboardLineProblem].flatMap(
      (problem) => problem(name, content) ?? []
    )
  )
  if (problems.length) throw new Error(problems.join('\n'))
  // Before anything is sent to the device: each try would add the messages to its inbox again.
  if (contents.some(({ content }) => flowSeed(content))) await requireMetro(port)

  const missing = contents
    .flatMap(({ content }) => flowShare(content))
    .filter((file) => file !== 'screen' && !fs.existsSync(path.join(SCREENSHOTS_DIR, file)))
  if (missing.length) throw new Error(`Not in .maestro/files/screenshots: ${missing.join(', ')}`)
  const folders = [...new Set(contents.flatMap(({ content }) => flowFiles(content)))]
  for (const folder of folders) {
    const names = pushFiles(resolveSerial(serial), path.join(MAESTRO_DIR, 'files', folder))
    console.log(`Copied ${names.join(', ')} to the device's Downloads`)
  }
  const groups = groupFlowsBySeed(
    contents.map(({ name, content }) => ({ name, seed: flowSeed(content), changesData: flowChangesSeed(content) }))
  )
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-screens-'))
  console.log(`Screenshots, recordings and Maestro's logs go to ${outputDir}`)
  let status = 0
  const failed: string[] = []
  const rerun = (notRun: string[] = []) =>
    printRerun({ job: 'screens', flows: [...failed, ...notRun], serial, port }, flows.length, notRun.length)
  for (const [index, group] of groups.entries()) {
    const headers = contents.filter(({ name }) => group.flows.includes(name)).map(({ content }) => content)
    const names = headers.flatMap(
      (content) => Object.keys({ ...flowDevice(content), ...flowThen(content)?.settings }) as DeviceSettingName[]
    )
    const work = () => runGroup(jobDir, group, headers, outputDir, serial, port)
    let result: number
    try {
      result = names.length
        ? await withDeviceSettingsRestored(emulatorShell(resolveSerial(serial)), names, work)
        : await work()
    } catch (error) {
      rerun(groups.slice(index).flatMap((left) => left.flows))
      throw error
    }
    if (result) {
      const isOne = group.flows.length === 1
      failed.push(
        ...(isOne ? group.flows : failedOf(jobDir, group.flows, path.join(outputDir, outputName(group.flows))))
      )
    }
    status = result || status
  }
  console.log(`\nScreenshots, recordings and Maestro's logs are in ${outputDir}`)
  rerun()
  return status
}

/** Says when the emulator is short of memory. Without a device to ask, the job itself tells what is wrong. */
function warnAboutMemory(serial: string | undefined): void {
  let warning: string | undefined
  try {
    const device = resolveSerial(serial)
    warning = memoryWarning(deviceShell(device), device)
  } catch {
    return
  }
  if (warning) console.warn(warning)
}

interface RunOptions {
  job: MaestroJob
  filter?: string
  serial?: string
  port: number
  record: boolean
  /** Only the flows a change touches, compared with where HEAD left this branch or commit. */
  changedSince?: string
  isListOnly: boolean
}

/** The flows a change touches, out of the ones named. Prints why. */
function touchedFlows(job: MaestroJob, named: readonly string[], base: string): string[] {
  const { files, since } = changedFiles(REPO_ROOT, base)
  const selection = selectChanged(readRepository(REPO_ROOT), job, files)
  const flows = named.filter((name) => selection.flows.some(({ flow }) => flow === name))
  console.log(selectionLines(selection, { job, flows, base, since, changed: files.length }).join('\n'))
  return flows
}

async function run({ job, filter, serial, port, record, changedSince, isListOnly }: RunOptions): Promise<number> {
  const jobDir = path.join(MAESTRO_DIR, job)
  const named = selectFlows(fs.readdirSync(jobDir), filter)
  if (!named.length) {
    console.error(`No flow in .maestro/${job} starts with "${filter}".`)
    return 1
  }

  const flows = changedSince ? touchedFlows(job, named, changedSince) : named
  if (isListOnly) {
    if (!changedSince) console.log(flows.join('\n'))
    return 0
  }
  if (!flows.length) {
    console.log('Nothing to run.')
    return 0
  }
  warnAboutMemory(serial)

  if (job === 'screens') return runScreens(jobDir, flows, serial ?? process.env.ANDROID_SERIAL, port)

  const device = resolveSerial(serial)
  requireBaselineStatusBar(deviceShell(device), device)
  const rerunFailed = (outputDir: string) =>
    printRerun({ job, record, flows: failedOf(jobDir, flows, outputDir), serial, port }, flows.length)

  if (!record) {
    console.log(`Running ${flows.join(', ')} from .maestro/${job}`)
    const testOutputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-visual-'))
    const status = await runMaestro(maestroArgs({ flows, serial: device, port, testOutputDir }), jobDir)
    if (status === 0) {
      fs.rmSync(testOutputDir, { recursive: true, force: true })
      return 0
    }
    console.log(`\nScreenshots and Maestro's logs are in ${testOutputDir}`)
    rerunFailed(testOutputDir)
    return status
  }

  // Maestro saves takeScreenshot files under its output folder; only the baselines are copied back.
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-visual-'))
  console.log(`Recording the baselines of ${flows.join(', ')}`)
  const status = await runMaestro(
    maestroArgs({ flows, serial: device, port, record: true, testOutputDir: workDir }),
    jobDir
  )

  // Read again: the system UI may have started again while Maestro ran, and then the images are a few pixels off.
  requireBaselineStatusBar(
    deviceShell(device),
    device,
    `It changed while the images were recorded, so no baseline was replaced. They are in ${workDir}`
  )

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
    rerunFailed(workDir)
    return status
  }
  fs.rmSync(workDir, { recursive: true, force: true })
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
        update: { type: 'boolean' },
        changed: { type: 'boolean' },
        base: { type: 'string' },
        list: { type: 'boolean' },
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

  if (values.base !== undefined && !values.changed) {
    console.error('--base goes with --changed: it is what the change is compared with.')
    return 2
  }
  if (positionals.length > 2) {
    console.error(`Give the flows as one list: ${positionals.slice(1).join(',')}`)
    return 2
  }

  return run({
    job: job as MaestroJob,
    filter,
    serial: values.serial,
    port: parsePort(values.port),
    record: values.update ?? false,
    changedSince: values.changed ? (values.base ?? DEFAULT_BASE) : undefined,
    isListOnly: values.list ?? false,
  })
}

stopOnSignals()
main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code
  },
  (error: Error) => {
    console.error(error.message)
    process.exitCode = 1
  }
)
