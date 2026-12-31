import type { AppDb } from '@/services/database/app-db'
import {
  deleteReceiptRows,
  deleteReceiptRowsWithoutTransaction,
  fetchReceiptFiles,
} from '@/services/database/receipts-repository'
import { deleteReceiptFiles, listReceiptFiles, receiptFileAddress, unfinishedReceiptFiles } from './receipt-files'
import { missingFiles } from './sealed-files'
import { removeShareCopies } from './share-copy'

// It goes by what is there, and never by what can be read: a receipt that can't be decrypted keeps its row and its files.

async function cleanUp(db: AppDb, orDeleted: boolean): Promise<void> {
  await deleteReceiptRowsWithoutTransaction(db, orDeleted)
  // In this order, and the first two at once. A file that has no row in the end had none when it was listed, or has lost
  // it since: one that is still waited for then is among the unfinished.
  const files = listReceiptFiles()
  const unfinished = unfinishedReceiptFiles()
  const rows = await fetchReceiptFiles(db)
  const withRow = new Set(rows.flatMap(({ file, previewFile }) => [file, previewFile]))
  deleteReceiptFiles(files.filter((file) => !withRow.has(file) && !unfinished.has(file)))

  // Only the receipt itself counts: its small picture can be made again.
  const listed = new Set(files)
  const notListed = rows.filter(({ file }) => !listed.has(file))
  const missing = new Set(await missingFiles(notListed.map(({ file }) => receiptFileAddress(file))))
  const gone = notListed.filter(({ file }) => missing.has(receiptFileAddress(file)))
  deleteReceiptFiles(
    await deleteReceiptRows(
      db,
      gone.map(({ id }) => id)
    )
  )
}

/** It never rejects: what could not be done now is done at the next start. */
async function cleanUpQuietly(db: AppDb, orDeleted: boolean): Promise<void> {
  try {
    await cleanUp(db, orDeleted)
  } catch (error) {
    console.warn('Cleaning up the receipts failed', error)
  }
}

/** Deletes the receipts of expenses that were just deleted for good. */
export function removeReceiptsOfGone(db: AppDb): Promise<void> {
  return cleanUpQuietly(db, false)
}

function removeShareCopiesQuietly(): void {
  try {
    removeShareCopies()
  } catch (error) {
    console.warn('The shared copies of receipts could not be deleted', (error as Error).name)
  }
}

let atStart: Promise<void> | null = null

/**
 * Deletes what should be gone when the app starts: files without a row, rows without a file (after a restore from a
 * backup, which has no receipts), the receipts of expenses the user deleted, and the plain copy that was shared last.
 * Once for as long as the app runs, as for the screenshots (cleanUpAtStart).
 */
export function cleanUpReceiptsAtStart(db: AppDb): Promise<void> {
  if (!atStart) {
    removeShareCopiesQuietly()
    atStart = cleanUpQuietly(db, true)
  }
  return atStart
}
