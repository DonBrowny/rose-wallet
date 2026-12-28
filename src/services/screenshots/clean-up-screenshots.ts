import type { AppDb } from '@/services/database/app-db'
import {
  deleteScreenshotRowsOfFiles,
  deleteScreenshotRowsWithoutTransaction,
  fetchScreenshotFileNames,
} from '@/services/database/screenshots-repository'
import { deleteScreenshotFile, hasScreenshotFile, isUnfinished, listScreenshotFiles } from './screenshot-files'

async function cleanUp(db: AppDb, orDeleted: boolean): Promise<void> {
  await deleteScreenshotRowsWithoutTransaction(db, orDeleted)
  // The files first: one that gets its row in between has it in the second list. For a row without a file in the first
  // list, the folder is asked again.
  const files = listScreenshotFiles()
  const withRow = new Set(await fetchScreenshotFileNames(db))
  for (const file of files) {
    if (!withRow.has(file) && !isUnfinished(file)) deleteScreenshotFile(file)
  }
  const present = new Set(files)
  await deleteScreenshotRowsOfFiles(
    db,
    [...withRow].filter((file) => !present.has(file) && !hasScreenshotFile(file))
  )
}

/** It never rejects: what could not be done now is done at the next start. */
async function cleanUpQuietly(db: AppDb, orDeleted: boolean): Promise<void> {
  try {
    await cleanUp(db, orDeleted)
  } catch (error) {
    console.warn('Cleaning up the screenshots failed', error)
  }
}

/** Deletes the screenshots of expenses that were just deleted for good. Call it after each such deletion. */
export function removeScreenshotsOfGone(db: AppDb): Promise<void> {
  return cleanUpQuietly(db, false)
}

let atStart: Promise<void> | null = null

/**
 * Deletes what should be gone when the app starts: files without a row, rows without a file (after a restore from a
 * backup, which has no screenshots), and the screenshots of expenses the user deleted. Once for as long as the app runs:
 * its start-up steps run again for the share sheet, while an expense deleted in Rose can still be brought back.
 */
export function cleanUpAtStart(db: AppDb): Promise<void> {
  atStart ??= cleanUpQuietly(db, true)
  return atStart
}
