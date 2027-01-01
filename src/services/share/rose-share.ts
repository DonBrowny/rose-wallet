import type { SharePlace } from '@/types/share-place'
import { requireOptionalNativeModule } from 'expo'

/**
 * What another app shared with Rose from Android's share drawer: one image of it. Of several at once each has a sheet of
 * its own, one after the other (#285), and `position`, `count` and `shared` say which one this is.
 */
export interface SharedImage extends SharePlace {
  /** One image of a share. The calls below do nothing once another image or share has taken its place. */
  id: string
  /**
   * The image, copied into Rose's own files. Deleted when its sheet is answered or the window closes, or once nothing
   * needs it any more (keepSharedImage). None when Rose could not open it.
   */
  uri: string | null
}

/** As the native module gives it: one made before #285 says nothing of its place. */
type NativeShare = Pick<SharedImage, 'id' | 'uri'> & Partial<SharePlace>

type ShareEvent =
  /** Another share takes the place of the one in the sheet, or the next image of the same share does. */
  | 'onShare'
  /** Android's Back, while the sheet is up. */
  | 'onBack'
  /** Rose's main window or the share sheet's came to the front. */
  | 'onWindowChange'

interface RoseShare {
  addListener: (event: ShareEvent, listener: () => void) => { remove: () => void }
  isShareInFront: () => boolean
  isInFront: (id: string) => boolean
  getShare: () => Promise<NativeShare | null>
  sheetShown: (id: string) => Promise<void>
  keep: (id: string) => void
  letGo: (id: string) => void
  close: (id: string) => Promise<void>
  /** Made before #285: none. */
  next?: (id: string) => Promise<void>
  openApp: (id: string) => Promise<void>
  setTheme: (name: string | null) => Promise<void>
}

/** modules/rose-share. A development build made before #216 has none, and then nothing can be shared with it. */
const native = () => requireOptionalNativeModule<RoseShare>('RoseShare')

// None of these calls can fail in a way the user could act on: without a window left there is nothing to do.
const ignore = () => {}

/** The image the sheet is about, once it is copied. */
export async function getSharedImage(): Promise<SharedImage | null> {
  const share = await native()?.getShare()
  if (!share) return null
  const { position = 1, count = 1, shared = count } = share
  return { id: share.id, uri: share.uri, position, count, shared }
}

/** Returns what stops it. */
export function onShareEvent(event: ShareEvent, listener: () => void): () => void {
  const subscription = native()?.addListener(event, listener)
  return () => subscription?.remove()
}

/** The sheet is up. Before this, Android itself closes the window on Back and on a tap. */
export function shareSheetShown(id: string): void {
  native()?.sheetShown(id).catch(ignore)
}

/** How many still need the image of a share, by its id. */
const uses = new Map<string, number>()

/**
 * Keeps the copy of a share's image until the function it returns is called, also when the user goes elsewhere or shares
 * another image. The open sheet keeps it, and so does each save the user asked for: a save starts while the sheet is
 * there, so there is no moment between the two in which Android could delete it. An app that ends in between leaves the
 * copy to its next start.
 */
export function keepSharedImage(id: string): () => void {
  if (!uses.has(id)) native()?.keep(id)
  uses.set(id, (uses.get(id) ?? 0) + 1)
  let isKept = true
  return () => {
    if (!isKept) return
    isKept = false
    const left = uses.get(id)! - 1
    if (left > 0) {
      uses.set(id, left)
      return
    }
    uses.delete(id)
    native()?.letGo(id)
  }
}

/**
 * Ends the sheet's window: the app that shared is in front again. Every image of the share goes, those that were not
 * reached too, unless something still needs it
 * (keepSharedImage). Android does the same when the user goes elsewhere, and says nothing of it: the root unmounts, so
 * what Rose does by itself has to stop then.
 */
export function closeShare(id: string): void {
  native()?.close(id).catch(ignore)
}

/**
 * The user answered the sheet of this image: the next image of the same share comes in the window (an onShare event),
 * or the window closes after the last, as with closeShare. The image goes, unless something still needs it.
 */
export function nextShare(id: string): void {
  const module = native()
  if (!module) return
  ;(module.next ? module.next(id) : module.close(id)).catch(ignore)
}

/** As closeShare, but with Rose itself in front. */
export function openRoseFromShare(id: string): void {
  native()?.openApp(id).catch(ignore)
}

/** Whether the window in front is the share sheet's, over another app, and not Rose's own. */
export function isShareInFront(): boolean {
  return native()?.isShareInFront() ?? false
}

/**
 * Whether the user sees the sheet of this share now. False from the moment they leave, or another share comes, although
 * the root stays until Android has destroyed the window, some seconds later at times. AppState can't tell: the app is
 * active again as soon as Rose itself, or the window of another share, is in front.
 */
export function isSheetInFront(id: string): boolean {
  return native()?.isInFront(id) ?? false
}

/**
 * The theme chosen in the app, for the scrim of the next share, which Android draws before the app runs. With none
 * chosen it goes by the phone's dark mode.
 */
export function rememberShareTheme(chosen: string | undefined): void {
  native()
    ?.setTheme(chosen ?? null)
    .catch(ignore)
}
