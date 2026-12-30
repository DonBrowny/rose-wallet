import { noBackupDirectory } from '@/services/screenshots/screenshot-folders'
import { Directory } from 'expo-file-system'

/**
 * The plain files of receipts, each only until it is stored encrypted: a photo from the camera, and the copy of a chosen
 * file. Android's backup leaves the folder out, and each start of the app empties it: ReceiptCopies.kt of rose-camera,
 * which spares one photo (takeWaitingPhoto()).
 */
export const RECEIPT_COPIES_FOLDER = 'receipt-copies'

/** The names of the copies that are there now. */
export function listReceiptCopies(): string[] {
  const folder = new Directory(noBackupDirectory(), RECEIPT_COPIES_FOLDER)
  return folder.exists ? folder.list().map(({ uri }) => uri.replace(/\/$/, '').split('/').pop() as string) : []
}
