// What a `# share:` flow does on the device: put an image where other apps keep theirs, share it with Rose by the
// intent an app sends, and read back what came of it. Only made-up images: they reach the phone's pictures.
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { DatabaseSync } from 'node:sqlite'
import { adb, copyDatabaseOut, leaveUpdated, runAs, stopApp } from '../device-data/device'
import { MIGRATIONS_TABLE, readJournal } from '../device-data/migrations'
import type { Seed } from '../device-data/seed-types'
import { APP_ID, deviceShellQuote } from '../gallery/gallery-cli'
import type { ShareOptions, ShareRequest, ShareState } from './share-server'

const FOLDER = '/sdcard/Pictures/rose-wallet-test'
const IMAGES = 'content://media/external/images/media'
const SHARE_ACTIVITY = `${APP_ID}/expo.modules.roseshare.ShareActivity`
/** SharedImage.kt keeps its copies there. */
const COPIES = 'cache/shared-images'
const INDEX_TIMEOUT_MS = 15_000
/** The name of the picture of the screen. */
const SCREEN = 'screen'

/**
 * The intent of an app that shares one image. The image goes in twice: `am` gives the right to read only to what is in
 * the data, where an app's own call gives it to the stream.
 */
export function shareCommand(uri: string): string {
  const quoted = deviceShellQuote(uri)
  return (
    `am start -a android.intent.action.SEND -t image/png -d ${quoted} --eu android.intent.extra.STREAM ${quoted} ` +
    `--grant-read-uri-permission -n ${SHARE_ACTIVITY}`
  )
}

/** The package of the activity in front, from `dumpsys activity activities`. */
export function frontPackage(dump: string): string {
  return /topResumedActivity=ActivityRecord\{\S+ \S+ ([^/\s]+)\//.exec(dump)?.[1] ?? 'none'
}

/** How many of the tasks Recents shows are Rose's, from `dumpsys activity recents`. */
export function recentsOfRose(dump: string): number {
  // The tasks Android keeps come first in the dump, those it shows after them.
  const [, ...shown] = dump.split(/^\s*\* RecentTaskInfo #\d+:/m)
  return shown.filter((task) => task.includes(`${APP_ID}/`)).length
}

const OFFERS = {
  image: 'android.intent.action.SEND -t image/png',
  text: 'android.intent.action.SEND -t text/plain',
  video: 'android.intent.action.SEND -t video/mp4',
  images: 'android.intent.action.SEND_MULTIPLE -t image/png',
}

function pendingMigrations(serial: string): number | null {
  let file
  try {
    file = copyDatabaseOut(serial)
  } catch {
    return null
  }
  const db = new DatabaseSync(file)
  const { count } = db.prepare(`SELECT count(*) AS count FROM ${MIGRATIONS_TABLE}`).get() as { count: number }
  db.close()
  return readJournal().length - count
}

function readState(serial: string): ShareState {
  const shell = (command: string) => adb(serial, ['shell', command])
  const copies = runAs(serial, `if [ -d ${COPIES} ]; then ls ${COPIES}; fi`)
  return {
    copies: copies.split(/\s+/).filter(Boolean).length,
    front: frontPackage(shell('dumpsys activity activities')),
    recents: recentsOfRose(shell('dumpsys activity recents')),
    offeredFor: Object.entries(OFFERS)
      .filter(([, intent]) => shell(`cmd package query-activities --brief -a ${intent}`).includes(SHARE_ACTIVITY))
      .map(([name]) => name),
    pendingMigrations: pendingMigrations(serial),
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Puts the image in the phone's pictures. Returns its address there, which another app would share. */
async function putImage(serial: string, file: string, name: string): Promise<string> {
  const target = `${FOLDER}/${name}`
  adb(serial, ['shell', `mkdir -p ${FOLDER}`])
  adb(serial, ['push', file, target])
  adb(serial, ['shell', `am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d 'file://${target}'`])
  const query = `content query --uri ${IMAGES} --projection _id --where "_data LIKE '%/rose-wallet-test/${name}'"`
  const started = Date.now()
  while (Date.now() - started < INDEX_TIMEOUT_MS) {
    const id = /_id=(\d+)/.exec(adb(serial, ['shell', query]))?.[1]
    if (id) return `${IMAGES}/${id}`
    await sleep(300)
  }
  throw new Error(`Android did not list ${name} among its pictures.`)
}

interface ShareDevice {
  serial: string
  /** .maestro/files/screenshots. */
  imagesDir: string
  /** The flow's seed, for `updatedFrom`. */
  seed: Seed
}

export interface ShareHandler {
  answer: (request: ShareRequest) => Promise<ShareState>
  /** Takes the images off the phone again. */
  cleanUp: () => void
}

/** Answers a flow's requests on this device. */
export function shareHandler({ serial, imagesDir, seed }: ShareDevice): ShareHandler {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-share-'))
  const picture = path.join(workDir, `${SCREEN}.png`)

  async function share(file: string, { cold, updatedFrom, extraMegabytes, isDamaged, asFile }: ShareOptions) {
    let source = file === SCREEN ? picture : path.join(imagesDir, file)
    let name = path.basename(source)
    if (extraMegabytes || isDamaged) {
      const bytes = isDamaged ? Buffer.from('This is no image.') : fs.readFileSync(source)
      name = `${isDamaged ? 'damaged' : 'large'}-${name}`
      source = path.join(workDir, name)
      fs.writeFileSync(source, Buffer.concat([bytes, Buffer.alloc((extraMegabytes ?? 0) * 1024 * 1024)]))
    }
    const uri = await putImage(serial, source, name)
    if (updatedFrom) leaveUpdated(serial, seed, updatedFrom)
    else if (cold) stopApp(serial)
    adb(serial, ['shell', shareCommand(asFile ? `file://${FOLDER}/${name}` : uri)])
  }

  return {
    answer: async (request) => {
      if (request.do === 'share') await share(request.file, request)
      if (request.do === 'picture') {
        fs.writeFileSync(
          picture,
          execFileSync('adb', ['-s', serial, 'exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 })
        )
      }
      return readState(serial)
    },
    cleanUp: () => {
      fs.rmSync(workDir, { recursive: true, force: true })
      adb(serial, ['shell', `content delete --uri ${IMAGES} --where "_data LIKE '%/rose-wallet-test/%'"`])
      adb(serial, ['shell', `rm -rf ${FOLDER}`])
    },
  }
}
