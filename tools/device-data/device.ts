// What `pnpm device:data` does on the device: put a seed's database into the debug build, save its settings,
// start the app on Metro; and copy the database out for a check. `run-as` needs a debug build.
import { execFileSync, spawnSync } from 'child_process'
import { createHash } from 'crypto'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { APP_ID, chooseSerial, deepLinkAdbArgs, devClientUrl, onlineSerials } from '../gallery/gallery-cli'
import { buildDatabase } from './build-db'
import { DB_DIR, DB_PATH, DB_SIDE_FILES, seedSettingsUrl, settingsProblem, settingsStep } from './device-data-cli'
import type { DeviceDumpName, DeviceDumps } from './check-runner'
import type { Shell } from './device-settings'
import type { Seed } from './seed-types'

const LOG_TAG = 'ReactNativeJS'
const READ_SMS = 'android.permission.READ_SMS'
/** The bundle is there in some 3 s once Metro has made it. The first time takes 60 to 90 s; a cleared cache longer. */
const READY_TIMEOUT_MS = 240_000
/** How often the app's log is read while it starts. */
const POLL_MS = 300
const SMS_TIMEOUT_MS = 30_000

export function adb(serial: string, args: string[], input?: Buffer): string {
  return execFileSync('adb', ['-s', serial, ...args], {
    encoding: 'utf8',
    input,
    maxBuffer: 1 << 30,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
}

/** A command in the app's data folder, as the app's user. Needs a debug build. */
export function runAs(serial: string, command: string, input?: Buffer): string {
  return adb(serial, ['shell', `run-as ${APP_ID} sh -c '${command}'`], input)
}

export function resolveSerial(requested: string | undefined): string {
  const devices = execFileSync('adb', ['devices'], { encoding: 'utf8' })
  return chooseSerial(requested ?? process.env.ANDROID_SERIAL, onlineSerials(devices))
}

/** Where pushFiles puts files: the shared Downloads folder, which the system file picker shows. */
export const DEVICE_DOWNLOADS = '/sdcard/Download'

/** Copy each file of a folder to the device's Downloads, and have them indexed so the file picker lists them. */
export function pushFiles(serial: string, folder: string): string[] {
  const names = fs.readdirSync(folder).filter((name) => !name.startsWith('.') && name !== 'README.md')
  for (const name of names) {
    const target = `${DEVICE_DOWNLOADS}/${name}`
    adb(serial, ['push', path.join(folder, name), target])
    adb(serial, [
      'shell',
      'am',
      'broadcast',
      '-a',
      'android.intent.action.MEDIA_SCANNER_SCAN_FILE',
      '-d',
      `file://${target}`,
    ])
  }
  return names
}

/** Closes the app, as Force stop in Android's settings does. */
export function stopApp(serial: string): void {
  adb(serial, ['shell', 'am', 'force-stop', APP_ID])
}

/** Runs a command on the device. */
export function deviceShell(serial: string): Shell {
  return (command) => adb(serial, ['shell', command])
}

/** Runs a command on an emulator. Not on a real phone: this is for changing the phone's own settings. */
export function emulatorShell(serial: string): Shell {
  if (!serial.startsWith('emulator-')) throw new Error(`Only an emulator's settings are changed, not ${serial}.`)
  return deviceShell(serial)
}

/** The app's process, or undefined when it does not run. */
export function appPid(serial: string): string | undefined {
  // pidof fails when there is none.
  return adb(serial, ['shell', `pidof ${APP_ID} || true`]).trim() || undefined
}

/** What the app's own process has logged from JavaScript: nothing of an earlier one. Empty when it does not run. */
function appLog(serial: string): string {
  const pid = appPid(serial)
  if (!pid) return ''
  return adb(serial, ['logcat', '-d', `--pid=${pid.split(' ')[0]}`, '-s', `${LOG_TAG}:*`])
}

/** A message for the emulator's inbox. Made-up data only. */
export interface TestSms {
  /** As the phone shows it: a bank's sender ID (`AD-HDFCBK-S`) or a phone number. */
  sender: string
  /**
   * `<ACCOUNT>` becomes other digits each minute, so Rose never takes one for the same payment of an earlier run, and
   * `<RUN>` other letters: a merchant with it in its name is new in each run, whatever the inbox still holds. Each
   * place a placeholder stands gets the same value, so an account and a reference can both change.
   */
  body: string
}

/** The body with its placeholders filled in (see TestSms.body). */
export function fillIn(body: string, now: number): string {
  const minute = Math.floor(now / 60_000)
  const account = String(minute % 10_000).padStart(4, '0')
  // The letter that changes each minute comes first: two runs then start differently.
  const run = [0, 1, 2, 3].map((place) => String.fromCharCode(65 + (Math.floor(minute / 26 ** place) % 26))).join('')
  return body.replaceAll('<ACCOUNT>', account).replaceAll('<RUN>', run)
}

/** How many messages the inbox holds. Reads their ids only, never their text. */
function inboxCount(serial: string): number {
  const rows = adb(serial, ['shell', 'content query --uri content://sms/inbox --projection _id'])
  return rows.split('\n').filter((line) => line.startsWith('Row:')).length
}

/**
 * Sends messages to the emulator as a phone network does, so they arrive through Android into the inbox the app reads.
 * One at a time, each waiting for the one before: they arrive in the order given, the last one newest.
 */
export async function sendSms(serial: string, messages: readonly TestSms[]): Promise<void> {
  if (!serial.startsWith('emulator-')) throw new Error(`Only an emulator can be sent messages, not ${serial}.`)
  // One time for all of them: a merchant has one name in a run that goes past the minute.
  const now = Date.now()
  for (const { sender, body } of messages) {
    const before = inboxCount(serial)
    // The emulator console takes one line, and reads \n as a line break.
    const line = fillIn(body, now).replace(/\n/g, '\\n')
    const answer = adb(serial, ['emu', 'sms', 'send', sender, line])
    if (!answer.includes('OK'))
      throw new Error(`The emulator did not take the message from ${sender}: ${answer.trim()}`)
    const sent = Date.now()
    while (inboxCount(serial) <= before) {
      if (Date.now() - sent > SMS_TIMEOUT_MS) throw new Error(`The message from ${sender} did not reach the inbox.`)
      await sleep(500)
    }
  }
}

async function metroIsRunning(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://localhost:${port}/status`, { signal: AbortSignal.timeout(3000) })
    return (await response.text()).includes('packager-status:running')
  } catch {
    return false
  }
}

/** Throws, with the command that starts it, when Metro does not run on the port. */
export async function requireMetro(port: number): Promise<void> {
  if (await metroIsRunning(port)) return
  throw new Error(`Metro is not running on port ${port}. Start it: npx expo start --dev-client --port ${port}`)
}

/**
 * The device's clock and time zone. Seed dates resolve in the device's zone, as the app reads them: this sets TZ
 * for this process.
 */
export function deviceClock(serial: string): Date {
  const zone = adb(serial, ['shell', 'getprop persist.sys.timezone']).trim()
  if (zone) process.env.TZ = zone
  const epoch = Number(adb(serial, ['shell', 'date +%s']).trim())
  return Number.isFinite(epoch) && epoch > 0 ? new Date(epoch * 1000) : new Date()
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export interface LoadOptions {
  serial: string
  port: number
  at?: string
  /** Print progress. */
  log?: (line: string) => void
}

export interface LoadResult {
  /** What the seed says Home should show today, and why a flow should be skipped, if it should. */
  expectation?: { message: string; skip?: string }
  migrations: string[]
}

function buildSeed(seed: Seed, { now, at, log }: { now: Date; at?: string; log: (line: string) => void }) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-seed-'))
  const file = path.join(workDir, 'seed.db')
  const applied = buildDatabase(file, seed, { now, at })
  const last = applied[applied.length - 1]?.tag ?? 'none'
  log(`Built ${seed.name} at ${last} (${applied.length} migrations), for ${now.toString()}`)
  return { file, workDir, applied }
}

/** Replaces the app's database. The app must be stopped. */
function putDatabase(serial: string, file: string): void {
  runAs(serial, `mkdir -p ${DB_DIR} && rm -f ${DB_SIDE_FILES.join(' ')}`)
  // `adb shell` passes stdin through, byte for byte (`adb exec-in` with run-as does not).
  const bytes = fs.readFileSync(file)
  runAs(serial, `cat > ${DB_PATH}`, bytes)
  const onDevice = runAs(serial, `md5sum ${DB_PATH}`).trim().split(/\s+/)[0]
  if (onDevice !== createHash('md5').update(bytes).digest('hex')) {
    throw new Error(`The database on the device is not the one built (md5 ${onDevice}).`)
  }
}

/**
 * Leaves the app as an update does: stopped, with the seed's database as an older version had it, so its next start has
 * migrations to run. The app's settings stay.
 */
export function leaveUpdated(serial: string, seed: Seed, at: string): void {
  stopApp(serial)
  const { file, workDir } = buildSeed(seed, { now: deviceClock(serial), at, log: console.log })
  putDatabase(serial, file)
  fs.rmSync(workDir, { recursive: true, force: true })
}

/**
 * Builds the seed's database, puts it into the app (stopped first), allows SMS access (or takes it away), starts the
 * app on Metro, and waits until the app has run its migrations and saved the seed's settings.
 */
export async function loadSeed(seed: Seed, { serial, port, at, log = console.log }: LoadOptions): Promise<LoadResult> {
  await requireMetro(port)
  const now = deviceClock(serial)

  const { file, workDir, applied } = buildSeed(seed, { now, at, log })

  stopApp(serial)
  // SMS access on, so Home never shows its "SMS access off" banner: a seeded Home is the same whatever an earlier
  // run left (home-sms-access.yaml denies it, and the banner's "Not now" count lives in the app's settings).
  // Seeds have no SMS rows, but with access a scan reads the last days of the inbox, so messages an earlier flow got
  // wait for review again. A seed that must have none starts without access.
  adb(serial, ['shell', `pm ${seed.smsAccess === false ? 'revoke' : 'grant'} ${APP_ID} ${READ_SMS}`])
  putDatabase(serial, file)
  fs.rmSync(workDir, { recursive: true, force: true })

  adb(serial, ['reverse', `tcp:${port}`, `tcp:${port}`])
  adb(serial, ['logcat', '-c'])
  adb(serial, deepLinkAdbArgs(devClientUrl(port)))
  log(`Started the app on Metro :${port}; waiting for its migrations and the settings link (up to 4 min)`)

  const started = Date.now()
  let linksSent = 0
  let lastLink = started
  while (Date.now() - started < READY_TIMEOUT_MS) {
    const output = appLog(serial)
    const problem = settingsProblem(output)
    if (problem) throw new Error(`The settings link failed: ${problem}`)
    const step = settingsStep(output, {
      linksSent,
      sinceStart: Date.now() - started,
      sinceLink: Date.now() - lastLink,
    })
    if (step === 'done') {
      const seconds = ((Date.now() - started) / 1000).toFixed(1)
      const links = linksSent > 1 ? `, ${linksSent} links` : ''
      log(`Ready: migrations ran and the settings are saved (${seconds} s${links})`)
      const expectation = seed.expectation?.(now)
      if (expectation) log(expectation.message)
      return { expectation, migrations: applied.map((migration) => migration.tag) }
    }
    if (step === 'send') {
      linksSent += 1
      lastLink = Date.now()
      adb(serial, deepLinkAdbArgs(seedSettingsUrl(seed.settings, linksSent)))
    }
    await sleep(POLL_MS)
  }
  throw new Error(
    `The app did not save the settings within ${READY_TIMEOUT_MS / 1000} s. Is the dev build on Metro :${port}? ` +
      `Its log: adb -s ${serial} logcat -d -s ${LOG_TAG}:*`
  )
}

/** Copies a file of the Mac into the app's data folder, byte for byte. */
export function copyFileIn(serial: string, file: string, devicePath: string): void {
  runAs(serial, `mkdir -p ${path.posix.dirname(devicePath)}`)
  // `adb shell` passes stdin through, as for a seed's database.
  runAs(serial, `cat > ${devicePath}`, fs.readFileSync(file))
}

/** Removes a folder of the app's data folder, with all in it. */
export function removeFolder(serial: string, folder: string): void {
  runAs(serial, `rm -rf ${folder}`)
}

/** Copies the app's database (and its -wal, so recent writes are in it) into a new temp folder. Returns the file. */
export function copyDatabaseOut(serial: string): string {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-check-'))
  const present = runAs(serial, `ls ${DB_DIR}`).split(/\s+/).filter(Boolean)
  for (const devicePath of [DB_PATH, ...DB_SIDE_FILES]) {
    const name = path.basename(devicePath)
    if (!present.includes(name)) continue
    const result = spawnSync('adb', ['-s', serial, 'exec-out', 'run-as', APP_ID, 'cat', devicePath], {
      maxBuffer: 1 << 30,
    })
    if (result.status !== 0) throw new Error(`Could not copy ${devicePath}: ${result.stderr.toString()}`)
    fs.writeFileSync(path.join(workDir, name.replace(path.basename(DB_PATH), 'app.db')), result.stdout)
  }
  const file = path.join(workDir, 'app.db')
  if (!fs.existsSync(file)) throw new Error(`The app has no database at ${DB_PATH}. Load a seed first.`)
  return file
}

/**
 * Each file in folders of the app's data folder (`cache/exports`) and in the folders inside them, by its place in the
 * data folder; none of a folder that is missing.
 */
export function copyFilesOut(serial: string, ...folders: string[]): Record<string, Buffer> {
  // `find` of a missing folder prints its error and still exits 0 through adb: list only a folder that is there.
  const lines = folders.flatMap((folder) =>
    runAs(serial, `if [ -d ${folder} ]; then find ${folder} -type f -exec stat -c "%s %n" {} +; fi`)
      .split(/\r?\n/)
      .filter(Boolean)
  )
  return Object.fromEntries(
    lines.map((line) => {
      const [, size, name] = /^(\d+) (.+)$/.exec(line) ?? []
      if (!name) throw new Error(`Could not list ${folders.join(', ')}: ${line}`)
      const { stdout } = spawnSync('adb', ['-s', serial, 'exec-out', `run-as ${APP_ID} sh -c 'cat "${name}"'`], {
        maxBuffer: 1 << 30,
      })
      // An error of `cat` comes as the file's content, with exit code 0: only the size tells.
      if (stdout.length !== Number(size)) {
        throw new Error(`Could not copy ${name}: ${stdout.length} bytes came, and it has ${size}.`)
      }
      return [name, stdout]
    })
  )
}

/** The command for each thing a check can ask Android about. --noredact: the notifications' own words. */
const DUMPS: Record<DeviceDumpName, string> = {
  alarms: 'dumpsys alarm',
  notifications: 'dumpsys notification --noredact',
  zone: 'date +%z',
}

/** What Android says of its alarms and of the notifications in the shade, as text. */
export function readDumps(serial: string, names: readonly DeviceDumpName[]): DeviceDumps {
  return Object.fromEntries(names.map((name) => [name, adb(serial, ['shell', DUMPS[name]])]))
}
