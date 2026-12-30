import { noBackupDirectory } from '@/services/screenshots/screenshot-folders'
import { Directory, File } from 'expo-file-system'
import crypto from 'react-native-quick-crypto'

// The encrypted files of the receipts, two for each: all of it, and its small picture. Each goes by a random name: its row
// in the table says what it is. sealed-files.ts writes and reads them.

/** In Android's folder that no backup takes, as the screenshots are: one PDF can be larger than all an app may back up. */
export const RECEIPTS_FOLDER = 'receipts'

/** The two files of a receipt, by name. */
export interface ReceiptFiles {
  file: string
  previewFile: string
}

/** Files whose row may still come: they are being written, or wait until their expense is saved. */
const unfinished = new Set<string>()

function folder(): Directory {
  return new Directory(noBackupDirectory(), RECEIPTS_FOLDER)
}

/** For sealed-files.ts. */
export function receiptFileAddress(name: string): string {
  return new File(folder(), name).uri
}

/** A name for a file that is written now. The clean-up leaves it alone until finishReceiptFiles(), or until Rose ends. */
export function newReceiptFile(): string {
  const name = crypto.randomBytes(16).toString('hex')
  unfinished.add(name)
  return name
}

/** They have their row now, or are gone. */
export function finishReceiptFiles(names: string[]): void {
  for (const name of names) unfinished.delete(name)
}

/** The names of those whose row may still come. */
export function unfinishedReceiptFiles(): Set<string> {
  return new Set(unfinished)
}

/** After their row, or when they never got one. One that cannot be deleted now goes at the next start. */
export function deleteReceiptFiles(names: string[]): void {
  for (const name of names) {
    try {
      const file = new File(folder(), name)
      if (file.exists) file.delete()
    } catch (error) {
      console.warn('A file of a receipt could not be deleted', error)
    }
  }
  finishReceiptFiles(names)
}

/** The names of all files. Expo gives none, and no error, when the phone can't list them. */
export function listReceiptFiles(): string[] {
  return folder().exists
    ? folder()
        .list()
        .map(({ uri }) => uri.replace(/\/$/, '').split('/').pop() as string)
    : []
}

/** Reset: every receipt and every small picture. */
export function removeAllReceipts(): void {
  if (folder().exists) folder().delete()
}
