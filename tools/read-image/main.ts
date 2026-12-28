// Reads an image on a device, as Rose does, and prints its lines and boxes. Development only.
//
//   pnpm device:read-image <file> [-s <serial>] [--port <metroPort>]
//
// It needs a dev build made since #217, and Metro running at --port. The JSON goes to stdout, so `> reading.json` keeps
// it (with `pnpm --silent`), and the rest to stderr. The image and what was read are deleted from the device at the end,
// also when it fails: a real receipt has the user's name, bank and payees on it, and must not enter the repository.
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import { format, resolveConfig } from 'prettier'
import { parseArgs } from 'util'
import type { ImageReading } from '../../src/dev/read-image-file'
import { cleaningUp, stopOnSignals } from '../device-data/clean-up'
import { appPid, copyFileIn, copyFilesOut, removeFolder, requireMetro, resolveSerial } from '../device-data/device'
import { deepLinkAdbArgs, devClientUrl, parsePort } from '../gallery/gallery-cli'
import { readImageUrl } from './read-image-cli'

const USAGE = `Usage:
  pnpm device:read-image <file>   Send an image to the dev build, have it read, and print its lines and boxes as JSON.

Options:
  -s, --serial <serial>   The device. Default: ANDROID_SERIAL, else the only device online.
  --port <port>           The Metro port the dev build runs on. Default 8081.`

/** As READ_IMAGE_FOLDER of src/dev/read-image-file.ts, from the app's data folder. */
const FOLDER = 'files/read-image'

/** The first bundle load takes 60 to 90 s; a cleared Metro cache longer. */
const TIMEOUT_MS = 240_000
/** A link sent while the bundle loads is lost, so it is sent again. */
const RESEND_MS = 15_000

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function read(file: string, serial: string, port: number): Promise<ImageReading> {
  const adb = (args: string[]) => execFileSync('adb', ['-s', serial, ...args], { stdio: 'pipe' })
  const run = `run-${Date.now()}`
  copyFileIn(serial, file, `${FOLDER}/${run}.image`)

  adb(['reverse', `tcp:${port}`, `tcp:${port}`])
  if (!appPid(serial)) {
    adb(deepLinkAdbArgs(devClientUrl(port)))
    await sleep(RESEND_MS)
  }
  const started = Date.now()
  let lastSent = 0
  while (Date.now() - started < TIMEOUT_MS) {
    if (Date.now() - lastSent > RESEND_MS) {
      adb(deepLinkAdbArgs(readImageUrl(run)))
      lastSent = Date.now()
    }
    await sleep(500)
    const text = copyFilesOut(serial, FOLDER)[`${FOLDER}/${run}.json`]?.toString('utf8')
    // It may be there before all of it is written.
    if (text?.endsWith('}')) return JSON.parse(text)
  }
  throw new Error(`The app did not read the image within ${TIMEOUT_MS / 1000} s. Is it a dev build made since #217?`)
}

async function main(argv: string[]): Promise<number> {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      serial: { type: 'string', short: 's' },
      port: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  const [file] = positionals
  if (values.help || !file) {
    console.error(USAGE)
    return values.help ? 0 : 2
  }
  if (!fs.existsSync(file)) throw new Error(`There is no file ${file}.`)

  const port = parsePort(values.port)
  await requireMetro(port)
  const serial = resolveSerial(values.serial)
  const { image, error, copy, ms } = await cleaningUp(
    () => removeFolder(serial, FOLDER),
    () => read(file, serial, port)
  )
  if (!image) {
    console.error(`${error?.code}: ${error?.message} (${ms} ms)`)
    return 1
  }
  // As the repository formats it: a word or a character is on a row of its own, with its box.
  const style = await resolveConfig(__filename)
  process.stdout.write(await format(JSON.stringify(image), { ...style, parser: 'json' }))
  console.error(`${image.width} x ${image.height}: ${image.lines.length} lines in ${ms} ms`)
  if (copy) console.error(`The copy, ${copy.width} x ${copy.height}: ${copy.lines} lines`)
  return 0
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
