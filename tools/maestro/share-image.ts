// What a `# share:` flow does on the device: put an image where other apps keep theirs, share it with Rose by the
// intent an app sends, and read back what came of it. Only made-up images: they reach the phone's pictures.
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import * as zlib from 'zlib'
import { DatabaseSync } from 'node:sqlite'
import { adb, copyDatabaseOut, leaveUpdated, runAs, stopApp } from '../device-data/device'
import { MIGRATIONS_TABLE, readJournal } from '../device-data/migrations'
import type { Seed } from '../device-data/seed-types'
import { APP_ID, deviceShellQuote } from '../gallery/gallery-cli'
import { parseStatusBarHeight } from './status-bar'
import type { OwnFile, PlaceRequest, ShareOptions, ShareRequest, ShareState, TapRequest } from './share-server'

const FOLDER = '/sdcard/Pictures/rose-wallet-test'
/** Where the Files app finds several files to share at once: a folder of its own in Downloads. */
export const PLACED = '/sdcard/Download/rose-wallet-share'
const PLACED_URI = 'content://com.android.externalstorage.documents/document/primary%3ADownload%2Frose-wallet-share'
const FILES_APP = 'com.google.android.documentsui'
const FOLDER_TYPE = 'vnd.android.document/directory'
const IMAGES = 'content://media/external/images/media'
const SHARE_ACTIVITY = `${APP_ID}/expo.modules.roseshare.ShareActivity`
/** SharedImage.kt keeps its copies there. */
const COPIES = 'no_backup/shared-images'
const INDEX_TIMEOUT_MS = 15_000
/** The name of the picture of the screen. */
const SCREEN = 'screen'

/** What an app calls the image it shares: BHIM most likely sends a file of no known type (#242). */
const IMAGE_TYPE = 'image/png'
const UNTYPED = 'application/octet-stream'

/**
 * The intent of an app that shares one image. The image goes in twice: `am` gives the right to read only to what is in
 * the data, where an app's own call gives it to the stream.
 */
export function shareCommand(uri: string, { isUntyped, text }: Pick<ShareOptions, 'isUntyped' | 'text'> = {}): string {
  const quoted = deviceShellQuote(uri)
  const words = text ? `--es android.intent.extra.TEXT ${deviceShellQuote(text)} ` : ''
  return (
    `am start -a android.intent.action.SEND -t ${isUntyped ? UNTYPED : IMAGE_TYPE} -d ${quoted} ` +
    `--eu android.intent.extra.STREAM ${quoted} ${words}--grant-read-uri-permission -n ${SHARE_ACTIVITY}`
  )
}

/** An image the runner leaves in Rose's own cache, and what may stand before the provider's name. */
const OWN_FILE = 'rose-own-image.png'
const USER_PREFIX: Record<OwnFile, string> = { plain: '', user: '0@', 'encoded-user': '0%40' }

/** The address of that image, by Rose's own provider. */
export function ownFileUri(form: OwnFile): string {
  return `content://${USER_PREFIX[form]}${APP_ID}.FileSystemFileProvider/cached_expo_files/${OWN_FILE}`
}

/**
 * The name of the file at this place (from 0) of several: `01-rose-test-bhim-person.png`, without its extension for BHIM.
 * Two digits, so `10-` comes after `09-` in the Files app, as it would not after `9-`.
 */
export function placedName(file: string, index: number, isUntyped = false): string {
  const name = path.basename(file)
  return `${String(index + 1).padStart(2, '0')}-${isUntyped ? name.replace(/\.[^.]+$/, '') : name}`
}

/** The intent of an app that names an image it may not read itself, so it can give no right to it. */
export function shareWithoutRightCommand(uri: string): string {
  return (
    `am start -a android.intent.action.SEND -t ${IMAGE_TYPE} --eu android.intent.extra.STREAM ${deviceShellQuote(uri)} ` +
    `-n ${SHARE_ACTIVITY}`
  )
}

/** The tap at `75%,90%` of a screen, whose size is in the answer to `wm size`. */
export function tapCommand(at: string, size: string): string {
  const parts = /^(\d+)%,(\d+)%$/.exec(at)
  // An override, when there is one, comes last.
  const [, width, height] = [...size.matchAll(/(\d+)x(\d+)/g)].at(-1) ?? []
  if (!parts || !width) throw new Error(`No place to tap at "${at}".`)
  const [x, y] = [(Number(parts[1]) * Number(width)) / 100, (Number(parts[2]) * Number(height)) / 100]
  return `input tap ${Math.round(x)} ${Math.round(y)}`
}

const MMS = 'content://mms'
/** The subject of the runner's messages, to find them again. */
const MMS_SUBJECT = 'rose-wallet-test'

/** Puts the image in a message of its own, as one that came with it. Only an emulator's shell may write one. */
function putInMessage(serial: string, file: string): string {
  const shell = (command: string, input?: Buffer) => adb(serial, ['shell', command], input)
  const idOf = (rows: string) => {
    const id = /_id=(\d+)/.exec(rows)?.[1]
    if (!id) throw new Error('Android kept no message for the picture.')
    return id
  }
  shell('cmd appops set com.android.shell WRITE_SMS allow')
  shell(`content insert --uri ${MMS} --bind msg_box:i:1 --bind m_type:i:132 --bind sub:s:${MMS_SUBJECT}`)
  const message = idOf(shell(`content query --uri ${MMS} --projection _id --where "sub='${MMS_SUBJECT}'"`))
  shell(`content insert --uri ${MMS}/${message}/part --bind ct:s:image/png --bind name:s:rose.png`)
  const uri = `${MMS}/part/${idOf(shell(`content query --uri ${MMS}/${message}/part --projection _id`))}`
  shell(`content write --uri ${uri}`, fs.readFileSync(file))
  return uri
}

function removeMessages(serial: string): void {
  adb(serial, ['shell', `content delete --uri ${MMS} --where "sub='${MMS_SUBJECT}'"`])
  adb(serial, ['shell', 'cmd appops set com.android.shell WRITE_SMS default'])
}

/** The package of the activity in front, from `dumpsys activity activities`. */
export function frontPackage(dump: string): string {
  return /topResumedActivity=ActivityRecord\{\S+ \S+ ([^/\s]+)\//.exec(dump)?.[1] ?? 'none'
}

/** The windows of Rose that Recents shows, by the name of the activity: from `dumpsys activity recents`. */
export function recentsOfRose(dump: string): string[] {
  // The tasks Android keeps come first in the dump, those it shows after them.
  const [, ...shown] = dump.split(/^\s*\* RecentTaskInfo #\d+:/m)
  return shown.flatMap((task) => new RegExp(`${APP_ID}/[\\w.]*?(\\w+)\\}`).exec(task)?.[1] ?? [])
}

/** How far down the screen two pictures are compared: under the status bar, and above any sheet. */
const BAND = { from: 0.1, to: 0.45 }
/** Every so many pixels, across and down. */
const STEP = 6

/** The brightness of the band, from what `screencap` gives without -p: a header, then four bytes for each pixel. */
function brightness(raw: Buffer): number[] {
  const width = raw.readUInt32LE(0)
  const height = raw.readUInt32LE(4)
  const header = raw.length - width * height * 4
  const values: number[] = []
  for (let y = Math.round(height * BAND.from); y < height * BAND.to; y += STEP) {
    for (let x = 0; x < width; x += STEP) {
      const at = header + (y * width + x) * 4
      values.push(raw[at] + raw[at + 1] + raw[at + 2])
    }
  }
  return values
}

/**
 * Whether `now` shows what `before` did, behind a scrim. A scrim changes every pixel by the same rule, so the two go up
 * and down together (their correlation is 1). A window with a ground of its own shows nothing of it.
 */
export function isSeenBehind(before: Buffer, now: Buffer): boolean {
  const [a, b] = [brightness(before), brightness(now)]
  if (a.length !== b.length) return false
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  const [meanA, meanB] = [mean(a), mean(b)]
  let [both, onlyA, onlyB] = [0, 0, 0]
  a.forEach((value, index) => {
    both += (value - meanA) * (b[index] - meanB)
    onlyA += (value - meanA) ** 2
    onlyB += (b[index] - meanB) ** 2
  })
  return both / Math.sqrt(onlyA * onlyB) > 0.98
}

/** A chunk of a PNG: its length, its name, its bytes and their checksum. */
function pngChunk(name: string, bytes: Buffer): Buffer {
  const named = Buffer.concat([Buffer.from(name), bytes])
  const [length, checksum] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(bytes.length)
  checksum.writeUInt32BE(zlib.crc32(named))
  return Buffer.concat([length, named, checksum])
}

/** A PNG of what `screencap` gives without -p, without its first `top` rows of pixels. */
export function pngWithoutTop(raw: Buffer, top: number): Buffer {
  const width = raw.readUInt32LE(0)
  const height = raw.readUInt32LE(4)
  const header = raw.length - width * height * 4
  const rows = Array.from({ length: height - top }, (_, index) => {
    const at = header + (top + index) * width * 4
    // Each row of a PNG starts with its filter: none.
    return Buffer.concat([Buffer.from([0]), raw.subarray(at, at + width * 4)])
  })
  const size = Buffer.alloc(13)
  size.writeUInt32BE(width, 0)
  size.writeUInt32BE(height - top, 4)
  // Eight bits for each of red, green, blue and alpha.
  size.set([8, 6], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', size),
    pngChunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

const OFFERS = {
  image: `android.intent.action.SEND -t ${IMAGE_TYPE}`,
  untyped: `android.intent.action.SEND -t ${UNTYPED}`,
  text: 'android.intent.action.SEND -t text/plain',
  video: 'android.intent.action.SEND -t video/mp4',
  images: `android.intent.action.SEND_MULTIPLE -t ${IMAGE_TYPE}`,
  untypedFiles: `android.intent.action.SEND_MULTIPLE -t ${UNTYPED}`,
}

function pendingMigrations(serial: string): number | null {
  try {
    const db = new DatabaseSync(copyDatabaseOut(serial))
    const { count } = db.prepare(`SELECT count(*) AS count FROM ${MIGRATIONS_TABLE}`).get() as { count: number }
    db.close()
    return readJournal().length - count
  } catch {
    // Locked by the flow, or not made yet.
    return null
  }
}

function readState(serial: string, before: Buffer | undefined): ShareState {
  const shell = (command: string) => adb(serial, ['shell', command])
  const copies = runAs(serial, `if [ -d ${COPIES} ]; then ls ${COPIES}; fi`)
  return {
    copies: copies.split(/\s+/).filter(Boolean).length,
    isRunning: shell(`pidof ${APP_ID} || true`).trim() !== '',
    front: frontPackage(shell('dumpsys activity activities')),
    isSeenBehind: before ? isSeenBehind(before, screencap(serial)) : null,
    recents: recentsOfRose(shell('dumpsys activity recents')),
    offeredFor: Object.entries(OFFERS)
      .filter(([, intent]) => shell(`cmd package query-activities --brief -a ${intent}`).includes(SHARE_ACTIVITY))
      .map(([name]) => name),
    pendingMigrations: pendingMigrations(serial),
  }
}

/** A picture of the screen: a header, then four bytes for each pixel. */
function screencap(serial: string): Buffer {
  return execFileSync('adb', ['-s', serial, 'exec-out', 'screencap'], { maxBuffer: 1 << 28 })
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
  /** The other app, before the first share over it. */
  let before: Buffer | undefined
  let hasMessage = false

  async function share(file: string, options: ShareOptions) {
    const { cold, updatedFrom, extraMegabytes, isDamaged, asFile, ownFile, inMessage, backAtOnce } = options
    let source = file === SCREEN ? picture : path.join(imagesDir, file)
    let name = path.basename(source)
    if (extraMegabytes || isDamaged) {
      const bytes = isDamaged ? Buffer.from('This is no image.') : fs.readFileSync(source)
      name = `${isDamaged ? 'damaged' : 'large'}-${name}`
      source = path.join(workDir, name)
      fs.writeFileSync(source, Buffer.concat([bytes, Buffer.alloc((extraMegabytes ?? 0) * 1024 * 1024)]))
    }
    const uri = await putImage(serial, source, name)
    if (frontPackage(adb(serial, ['shell', 'dumpsys activity activities'])) !== APP_ID) before = screencap(serial)
    if (updatedFrom) leaveUpdated(serial, seed, updatedFrom)
    else if (cold) stopApp(serial)
    if (ownFile) runAs(serial, `cat > cache/${OWN_FILE}`, fs.readFileSync(source))
    if (inMessage) hasMessage = true
    const notTheirs = ownFile ? ownFileUri(ownFile) : inMessage ? putInMessage(serial, source) : null
    const command = notTheirs
      ? shareWithoutRightCommand(notTheirs)
      : shareCommand(asFile ? `file://${FOLDER}/${name}` : uri, options)
    adb(serial, ['shell', backAtOnce ? `${command}; input keyevent BACK` : command])
  }

  /** Only these, in their order: what an earlier flow left goes first. */
  function place({ files, isUntyped }: PlaceRequest) {
    adb(serial, ['shell', `rm -rf ${PLACED} && mkdir -p ${PLACED}`])
    files.forEach((file, index) => {
      const source = file === SCREEN ? picture : path.join(imagesDir, file)
      adb(serial, ['push', source, `${PLACED}/${placedName(file, index, isUntyped)}`])
    })
    // The Files app, open at that folder: a flow finds no way there through its drawer that holds in every start.
    adb(serial, [
      'shell',
      `am force-stop ${FILES_APP}; am start -a android.intent.action.VIEW -t ${FOLDER_TYPE} -d '${PLACED_URI}'`,
    ])
  }

  /** One command for both, so that nothing but Android's own time lies between them. */
  async function tapAndLeave({ at, leaveFor, file }: TapRequest) {
    const tap = tapCommand(at, adb(serial, ['shell', 'wm size']))
    let leave = 'input keyevent HOME'
    if (leaveFor === 'share') {
      if (!file) throw new Error('A tap that leaves for a share needs a FILE.')
      const source = file === SCREEN ? picture : path.join(imagesDir, file)
      leave = shareCommand(await putImage(serial, source, path.basename(source)))
    }
    adb(serial, ['shell', `${tap}; ${leave}`])
  }

  return {
    answer: async (request) => {
      if (request.do === 'tap') await tapAndLeave(request)
      if (request.do === 'share') await share(request.file, request)
      if (request.do === 'place') place(request)
      // The image that a payment app shares has no clock at its top, as the phone's own screenshot does.
      if (request.do === 'picture') {
        const statusBar = parseStatusBarHeight(adb(serial, ['shell', 'dumpsys window'])) ?? 0
        fs.writeFileSync(picture, pngWithoutTop(screencap(serial), statusBar))
      }
      return readState(serial, before)
    },
    cleanUp: () => {
      fs.rmSync(workDir, { recursive: true, force: true })
      adb(serial, ['shell', `content delete --uri ${IMAGES} --where "_data LIKE '%/rose-wallet-test/%'"`])
      adb(serial, ['shell', `rm -rf ${FOLDER} ${PLACED}`])
      runAs(serial, `rm -f cache/${OWN_FILE}`)
      if (hasMessage) removeMessages(serial)
    },
  }
}
