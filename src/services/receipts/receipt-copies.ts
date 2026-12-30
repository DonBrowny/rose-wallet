import { noBackupDirectory } from '@/services/screenshots/screenshot-folders'
import { Directory, type File } from 'expo-file-system'

/**
 * The plain files of receipts, each only until it is stored encrypted or closed again: a photo from the camera, the copy
 * of a chosen file, and a PDF that is drawn from. Android's backup leaves the folder out, and each start of the app
 * empties it, before JavaScript runs: RoseCameraPackage.kt. It spares a photo that waits for takeWaitingPhoto().
 */
export const RECEIPT_COPIES_FOLDER = 'receipt-copies'

function folder(): Directory {
  return new Directory(noBackupDirectory(), RECEIPT_COPIES_FOLDER)
}

/** A new, empty file for a plain copy. Whoever makes it deletes it, or gives it to openPdf(), which then does. */
export function createReceiptCopy(name: string): File {
  // Outside the app's files and cache, Expo makes a new folder or file only from the folder that is there.
  if (!folder().exists) noBackupDirectory().createDirectory(RECEIPT_COPIES_FOLDER)
  return folder().createFile(name, null)
}

/** The names of the copies that are there now. */
export function listReceiptCopies(): string[] {
  return folder().exists
    ? folder()
        .list()
        .map(({ uri }) => uri.replace(/\/$/, '').split('/').pop() as string)
    : []
}
