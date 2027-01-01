import * as fs from 'fs'
import { phonePath } from './phone-files'

// The share window of modules/rose-share, for specs that check what becomes of the shared image: with its file, on the
// phone of phone-files.ts, and the rules by which ShareActivity.kt and SharedImage.kt delete it. Specs only:
//
//   jest.mock('expo', () => ({
//     ...jest.requireActual('expo'),
//     requireOptionalNativeModule: () => jest.requireActual('@/test-utils/share-window').shareModule,
//   }))

interface Share {
  id: string
  isKept: boolean
  hasLeft: boolean
  /** Which one of its share, and of how many (#285). */
  position: number
  count: number
  shared: number
  /** What was shared is no image Rose could open: there is no copy. */
  isUnopened: boolean
}

let shares: Share[] = []
/** The images of the last share, in their order. */
let batch: Share[] = []
let inWindow: Share | null = null
let listeners: { event: string; listener: () => void }[] = []

const fileOf = (id: string) => phonePath('no_backup', 'shared-images', id)
const deleteCopy = ({ id }: Share) => fs.rmSync(fileOf(id), { force: true })
const send = (sent: string) => listeners.filter(({ event }) => event === sent).forEach(({ listener }) => listener())

function leave(share: Share | null): void {
  if (!share) return
  share.hasLeft = true
  if (!share.isKept) deleteCopy(share)
}

/** Another app shares an image. It takes the place of the one in the window. */
export function shareImage(id: string): void {
  shareImages([id])
}

interface SeveralOptions {
  /** How many the other app gave, when Rose took fewer (the first ten). */
  shared?: number
  /** Those that Rose could not open: no copy is made of them. */
  unopened?: string[]
}

/**
 * Another app shares several images at once. Each is copied at once, the first is in the window, and the share takes the
 * place of all of the last one.
 */
export function shareImages(ids: string[], { shared = ids.length, unopened = [] }: SeveralOptions = {}): void {
  const isSecond = inWindow !== null && !inWindow.hasLeft
  batch.forEach(leave)
  batch = ids.map((id, index) => ({
    id,
    isKept: false,
    hasLeft: false,
    position: index + 1,
    count: ids.length,
    shared,
    isUnopened: unopened.includes(id),
  }))
  shares.push(...batch)
  fs.mkdirSync(phonePath('no_backup', 'shared-images'), { recursive: true })
  for (const share of batch) if (!share.isUnopened) fs.writeFileSync(fileOf(share.id), `the image ${share.id}`)
  inWindow = batch[0]
  if (isSecond) send('onShare')
}

/**
 * What Android does when the user goes to the home screen: `finish()`. Every image of the share leaves. The React root is
 * unmounted a moment later.
 */
export function finishWindow(): void {
  batch.forEach(leave)
}

export const pressBack = () => send('onBack')

export function resetShareWindow(): void {
  shares = []
  batch = []
  inWindow = null
  listeners = []
}

const find = (id: string) => shares.find((share) => share.id === id)

export const shareModule = {
  addListener(event: string, listener: () => void) {
    const added = { event, listener }
    listeners.push(added)
    return { remove: () => (listeners = listeners.filter((each) => each !== added)) }
  },
  isInFront: (id: string) => inWindow?.id === id && !inWindow.hasLeft,
  isShareInFront: () => inWindow !== null && !inWindow.hasLeft,
  getShare: async () =>
    inWindow && {
      id: inWindow.id,
      uri: inWindow.isUnopened ? null : `file://${fileOf(inWindow.id)}`,
      position: inWindow.position,
      count: inWindow.count,
      shared: inWindow.shared,
    },
  sheetShown: async () => {},
  keep(id: string) {
    const share = find(id)
    if (share) share.isKept = true
  },
  letGo(id: string) {
    const share = find(id)
    if (!share) return
    share.isKept = false
    if (share.hasLeft) deleteCopy(share)
  },
  async close(id: string) {
    if (inWindow?.id === id) finishWindow()
  },
  /** ShareActivity.showNext(): the next image of the share in the same window, or the window closes after the last. */
  async next(id: string) {
    if (inWindow?.id !== id || inWindow.hasLeft) return
    const next = batch[batch.indexOf(inWindow) + 1]
    if (!next) return finishWindow()
    leave(inWindow)
    inWindow = next
    send('onShare')
  },
  openApp: async () => {},
  setTheme: async () => {},
}
