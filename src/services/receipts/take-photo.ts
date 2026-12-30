import type { IncomingFile } from '@/types/receipt-file'
import { nativeCamera, withCamera } from './rose-camera'

/** Whether the phone has a camera app that takes a photo for another app. */
export function hasCamera(): boolean {
  return nativeCamera()?.hasCamera() ?? false
}

const photoAt = (uri: string | null): IncomingFile | null => (uri ? { uri } : null)

/**
 * Opens the phone's camera app. Resolves to the photo, or to null when the user came back without one. Rejects with a
 * ReceiptFileError, NO_CAMERA_APP, when none answers. A call while the camera opens (a double tap) resolves to null.
 *
 * When Android destroys only Rose's window behind the camera, this still resolves to the photo, but the screen that asked
 * is a new one. When it ends the whole app, nothing resolves: takeWaitingPhoto() gives the photo after the next start.
 */
export async function takePhoto(): Promise<IncomingFile | null> {
  return photoAt(await withCamera('NO_CAMERA_APP', (camera) => camera.takePhoto()))
}

/**
 * The photo that the user took after Android had ended Rose behind the camera. Null when there is none, or when they
 * came back without one. It is given once, and it is not checked: checkFile() says whether it is whole. Until this is
 * called, the photo is the one plain file that a start of the app leaves alone, for a week.
 *
 * Call it each time Rose's main window starts, and never from the share sheet: Rose can start for a shared image while the
 * camera is still open over its main window, and may be writing the photo. One that is not there yet stays expected.
 */
export async function takeWaitingPhoto(): Promise<IncomingFile | null> {
  if (!nativeCamera()) return null
  return photoAt(await withCamera('UNREADABLE', (camera) => camera.takeWaitingPhoto()))
}
