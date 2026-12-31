import type { AppDb } from '@/services/database/app-db'
import { removeReceiptsOfGone } from '@/services/receipts/clean-up-receipts'
import { removeReceiptsOfDeleted } from '@/services/receipts/receipts'
import { removeScreenshotsOfGone } from '@/services/screenshots/clean-up-screenshots'
import { removeScreenshotOfDeleted } from '@/services/screenshots/screenshots'

// What is kept with an expense in files of its own: its payment screenshot and its receipts. They go with it, and nothing
// does that by itself: the app's connection does not enforce foreign keys, and no database deletes a file.

/** Call it after each deletion of expenses for good. It never rejects: what fails is done at the next start. */
export async function removeFilesOfGone(db: AppDb): Promise<void> {
  await Promise.all([removeScreenshotsOfGone(db), removeReceiptsOfGone(db)])
}

/** For an expense the user deleted, once that can't be undone any more. Does nothing for one that was brought back. */
export async function removeFilesOfDeleted(db: AppDb, transactionId: number): Promise<void> {
  // Both are tried, also when one fails.
  await Promise.all([removeScreenshotOfDeleted(db, transactionId), removeReceiptsOfDeleted(db, transactionId)])
}
