import { requireOptionalNativeModule } from 'expo'

/** What another app shared with Rose from Android's share drawer. */
export interface SharedImage {
  /** One share. The calls below do nothing once another share has taken its place. */
  id: string
  /** The image, copied into Rose's cache; deleted when the sheet closes. None when Rose could not open it. */
  uri: string | null
}

type ShareEvent =
  /** Another share takes the place of the one in the sheet. */
  | 'onShare'
  /** Android's Back, while the sheet is up. */
  | 'onBack'
  /** Rose's main window or the share sheet's came to the front. */
  | 'onWindowChange'

interface RoseShare {
  addListener: (event: ShareEvent, listener: () => void) => { remove: () => void }
  isShareInFront: () => boolean
  getShare: () => Promise<SharedImage | null>
  sheetShown: (id: string) => Promise<void>
  close: (id: string) => Promise<void>
  openApp: (id: string) => Promise<void>
  setTheme: (name: string | null) => Promise<void>
}

/** modules/rose-share. A development build made before #216 has none, and then nothing can be shared with it. */
const native = () => requireOptionalNativeModule<RoseShare>('RoseShare')

// None of these calls can fail in a way the user could act on: without a window left there is nothing to do.
const ignore = () => {}

/** The share the sheet is about, once its image is in the cache. */
export async function getSharedImage(): Promise<SharedImage | null> {
  return (await native()?.getShare()) ?? null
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

/**
 * Ends the sheet's window: the app that shared is in front again. Deletes the image. Android does the same when the user
 * goes elsewhere, and says nothing of it: the root unmounts, so what is still under way has to stop then.
 */
export function closeShare(id: string): void {
  native()?.close(id).catch(ignore)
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
 * The theme chosen in the app, for the scrim of the next share, which Android draws before the app runs. With none
 * chosen it goes by the phone's dark mode.
 */
export function rememberShareTheme(chosen: string | undefined): void {
  native()
    ?.setTheme(chosen ?? null)
    .catch(ignore)
}
