import { noBackupDirectory } from '@/services/screenshots/screenshot-folders'
import { Directory, File } from 'expo-file-system'
import crypto from 'react-native-quick-crypto'

/**
 * The plain files of receipts, each only until it is stored encrypted or closed again: a photo from the camera, the
 * copy of a chosen file, and a PDF that is drawn from. Those of New expense wait here until Save (receipt-drafts.ts).
 * Android's backup leaves the folder out, and each start of the app empties it, before JavaScript runs:
 * RoseCameraPackage.kt. It spares a photo that waits for takeWaitingPhoto().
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

/** The address of a plain copy that something else will make, under a name that says nothing. No file is there yet. */
export function newReceiptCopyAddress(): string {
  return new File(folder(), crypto.randomBytes(16).toString('hex')).uri
}

/**
 * Gives a plain copy another name in the folder, and returns its new address. The bytes stay where they are. Before
 * Android 8 they don't: Expo copies the file there, and deletes the old one.
 */
export function renamePlainCopy(address: string, name: string): string {
  const file = new File(address)
  file.rename(name)
  return file.uri
}

/** One that cannot be deleted now goes at the next start. */
export function deletePlainCopy(address: string): void {
  try {
    const file = new File(address)
    if (file.exists) file.delete()
  } catch (error) {
    // Not the error itself: it has the address in it, and a copy that is shared is called after its shop.
    console.warn('A plain copy of a receipt could not be deleted', (error as Error).name)
  }
}

/** Reset: also the photo that waits for takeWaitingPhoto(), which then finds none. */
export function removeReceiptCopies(): void {
  if (folder().exists) folder().delete()
}

/** The names of the copies that are there now. */
export function listReceiptCopies(): string[] {
  return folder().exists
    ? folder()
        .list()
        .map(({ uri }) => uri.replace(/\/$/, '').split('/').pop() as string)
    : []
}
