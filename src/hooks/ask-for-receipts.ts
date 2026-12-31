import { chooseFiles } from '@/services/receipts/choose-files'
import { takePhoto } from '@/services/receipts/take-photo'
import type { ChosenFiles, IncomingFile } from '@/types/receipt-file'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { storage } from '@/utils/mmkv/storage'
import { receiptProblemToast } from '@/utils/receipt/receipt-words'

/**
 * Opens the camera app. Null when the user comes back without a photo, and when no camera app answers, which a toast then
 * says. `expenseId` is whose photo it is, or null for an expense that is not saved yet: when Android ends Rose behind the
 * camera, the next start keeps the photo with that expense (useWaitingPhoto), and deletes one that has none.
 */
export async function askForPhoto(expenseId: number | null): Promise<IncomingFile | null> {
  // Before the camera opens: Android can end Rose from then on.
  if (expenseId === null) storage.remove(MMKV_KEYS.RECEIPTS.PHOTO_FOR)
  else storage.set(MMKV_KEYS.RECEIPTS.PHOTO_FOR, expenseId)
  try {
    return await takePhoto()
  } catch {
    showToast(receiptProblemToast({ kind: 'no-camera' }))
    return null
  }
}

/** Opens the file picker, with `room` for so many. A toast says when that fails. */
export async function askForFiles(room: number): Promise<ChosenFiles> {
  try {
    return await chooseFiles(room)
  } catch {
    showToast(receiptProblemToast({ kind: 'unreadable', count: 1 }))
    return { files: [], leftOut: 0 }
  }
}
