// Lets a screen flow share an image with Rose while it runs (`# share: <file>`), as another app would, and ask the phone
// what came of it. The flow talks to it with .maestro/common/share.js. It listens on this machine only.
import * as http from 'http'
import type { AddressInfo } from 'net'

/** What a flow can ask for. */
export type ShareRequest =
  /** Share an image: `screen` is the last picture taken, any other name a file of .maestro/files/screenshots. */
  | ({ do: 'share'; file: string } & ShareOptions)
  /** Take a picture of the screen, to share later: a receipt of rosewallet://dev/receipt, for one. */
  | { do: 'picture' }
  /** Put several files where Android's Files app shows them, for the flow to share them from there at once. */
  | PlaceRequest
  /** Tap, and leave the sheet in the same moment: a flow's own steps are too far apart for that. */
  | TapRequest
  /** Only the state. */
  | { do: 'look' }

/**
 * Several files at once (#285): `am` can't send a list of addresses, and an app can. The flow shares them from Android's
 * Files app (`.maestro/screens/_share-from-files.yaml`), as a user does from a gallery. Each file is named for its place,
 * `01-rose-test-bhim-person.png`, so the Files app lists them in the order given, also from ten on, the same file twice too.
 */
export interface PlaceRequest {
  do: 'place'
  /** Files of .maestro/files/screenshots. */
  files: string[]
  /** Without their extension, so the Files app shares them as `application/octet-stream`, as BHIM most likely does. */
  isUntyped?: boolean
}

export interface TapRequest {
  do: 'tap'
  /** Where, in parts of the screen, as Maestro has it: `75%,90%`. */
  at: string
  /** For the home screen, or by sharing `file`. */
  leaveFor: 'home' | 'share'
  file?: string
}

export interface ShareOptions {
  /** Close Rose first, so that the share is what starts it. */
  cold?: boolean
  /** With the app closed, put its database back to this migration (`0006`), as an update that has yet to run them. */
  updatedFrom?: string
  /** Make the file this much larger, with bytes no image reader looks at. */
  extraMegabytes?: number
  /** Send bytes that are no image, under the image's name. */
  isDamaged?: boolean
  /** Send it as `application/octet-stream`, a file of no known type, as BHIM most likely does. */
  isUntyped?: boolean
  /** Send this text with it, as BHIM does with a promotion (`EXTRA_TEXT`). */
  text?: string
  /** Name the file itself, as old apps did, and not a content provider's. */
  asFile?: boolean
  /** Name an image in Rose's own cache, by Rose's own provider: `plain`, or with a user before it, also encoded. */
  ownFile?: OwnFile
  /** Name a picture in the phone's messages, which Rose may read and the sender may not. */
  inMessage?: boolean
  /** Press Back right after the share. */
  backAtOnce?: boolean
}

export type OwnFile = 'plain' | 'user' | 'encoded-user'

/** What a flow can check after each request. */
export interface ShareState {
  /** Copies of shared images in Rose's files. */
  copies: number
  /** Rose has a process. Android can end it for memory once the user has left, and then nothing is left to delete a copy. */
  isRunning: boolean
  /** The app in front: its package. */
  front: string
  /** Whether the app that shared can still be seen, darker, over the upper half of the screen. null before a share. */
  isSeenBehind: boolean | null
  /** The windows of Rose that Recents shows: only ever `MainActivity`. */
  recents: string[]
  /**
   * What Rose is offered for in the share drawer, of one image, one file of no known type (`untyped`), a text, a video,
   * several images and several such files.
   */
  offeredFor: string[]
  /** The database migrations that have not run. null while the database cannot be read. */
  pendingMigrations: number | null
}

export interface ShareServer {
  url: string
  close: () => void
}

function readBody(request: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => resolve(body))
    request.on('error', reject)
  })
}

/** Each request is done when it is answered: with what `answer` gives, or a 500 with the reason. */
export async function startShareServer(answer: (request: ShareRequest) => Promise<ShareState>): Promise<ShareServer> {
  const server = http.createServer((request, response) => {
    readBody(request)
      .then((body) => answer(JSON.parse(body)))
      .then(
        (state) => response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(state)),
        (error: Error) => response.writeHead(500).end(error.message)
      )
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address() as AddressInfo
  return { url: `http://127.0.0.1:${port}`, close: () => server.close() }
}
