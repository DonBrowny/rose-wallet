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
}

let shares: Share[] = []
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
  const isSecond = inWindow !== null && !inWindow.hasLeft
  leave(inWindow)
  inWindow = { id, isKept: false, hasLeft: false }
  shares.push(inWindow)
  fs.mkdirSync(phonePath('no_backup', 'shared-images'), { recursive: true })
  fs.writeFileSync(fileOf(id), `the image ${id}`)
  if (isSecond) send('onShare')
}

/** What Android does when the user goes to the home screen: `finish()`. The React root is unmounted a moment later. */
export function finishWindow(): void {
  leave(inWindow)
}

export const pressBack = () => send('onBack')

export function resetShareWindow(): void {
  shares = []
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
  getShare: async () => inWindow && { id: inWindow.id, uri: `file://${fileOf(inWindow.id)}` },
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
  openApp: async () => {},
  setTheme: async () => {},
}
