import type { Screenshot, ScreenshotApp } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import {
  deleteScreenshotRow,
  deleteScreenshotRowOfDeleted,
  fetchScreenshotRow,
  insertScreenshot,
  type StoredScreenshot,
} from '@/services/database/screenshots-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import type { ReadScreenshot, ScreenshotMarks, ScreenshotReading } from '@/types/screenshot'
import { encryptText, tryDecryptText } from '@/utils/crypto/secure-text'
import { File } from 'expo-file-system'
import { scaleBox } from './scale-box'
import { deleteScreenshotFile, readScreenshotFile, withNewScreenshotFile } from './screenshot-files'

// The payment screenshot of an expense: a row in `screenshots` and an encrypted file. A file is always written before
// its row and deleted after it, so what is cut short leaves a file without a row, which cleanUpScreenshots deletes.

/** A receipt stays easy to read at this width, and takes 130 to 190 KB. */
export const MAX_WIDTH = 1080

/** An image that is a file on the phone, with what was read in it. */
export interface NewKeptScreenshot extends ReadScreenshot {
  app: ScreenshotApp
}

/** A smaller JPEG of the image. The module's own copy, which anyone could open, is deleted at once. */
async function shrunk(uri: string) {
  const { path, width, height } = await shrinkImage(uri, { maxWidth: MAX_WIDTH })
  const copy = new File(`file://${path}`)
  try {
    return { image: await copy.bytes(), width, height }
  } finally {
    copy.delete()
  }
}

/**
 * Stores a screenshot encrypted, and has `save` make its row, with insertScreenshot and in one transaction with whatever
 * belongs to it. When `save` throws or resolves to false, the file is deleted again. Resolves to what `save` does.
 * Throws an ImageReadError for a file that is no image.
 */
export async function withStoredScreenshot(
  { image, crop, marks, reading, app }: NewKeptScreenshot,
  save: (stored: StoredScreenshot) => Promise<boolean>
): Promise<boolean> {
  const { image: jpeg, ...size } = await shrunk(image.uri)
  const { merchant, amount, status } = marks
  const scaled: ScreenshotMarks = {
    ...(merchant && { merchant: scaleBox(merchant, image, size) }),
    ...(amount && { amount: scaleBox(amount, image, size) }),
    ...(status && { status: scaleBox(status, image, size) }),
  }
  return withNewScreenshotFile(jpeg, (file) =>
    save({
      file,
      ...size,
      crop: scaleBox(crop, image, size),
      marks: scaled,
      reading: encryptText(JSON.stringify(reading)),
      app,
    })
  )
}

/**
 * Keeps a screenshot with a transaction, whatever brought that one. Resolves to false, with nothing changed, when the
 * transaction has one already. One that can't be read any more shows nowhere, so the new one takes its place.
 */
export async function keepScreenshot(
  db: AppDb,
  transactionId: number,
  screenshot: NewKeptScreenshot
): Promise<boolean> {
  const unreadable = await findUnreadableFile(db, transactionId)
  const isKept = await withStoredScreenshot(screenshot, (stored) =>
    insertScreenshot(db, transactionId, stored, unreadable)
  )
  if (isKept && unreadable) deleteScreenshotFile(unreadable)
  return isKept
}

/**
 * The file of a transaction's screenshot when it can never be read again, for insertScreenshot, which then replaces it.
 * Null when there is no screenshot, when it can be read, and when it only could not be read this time.
 */
export async function findUnreadableFile(db: AppDb, transactionId: number): Promise<string | null> {
  const row = await fetchScreenshotRow(db, transactionId)
  if (!row) return null
  try {
    return (await readRow(row)) ? null : row.file
  } catch (error) {
    console.warn('A screenshot could not be read this time', error)
    return null
  }
}

function readingOf(stored: string): ScreenshotReading | null {
  const text = tryDecryptText(stored)
  if (text === null) return null
  const { date, ...reading } = JSON.parse(text) as Omit<ScreenshotReading, 'date'> & { date?: string | null }
  return { ...reading, ...(date !== undefined && { date: date === null ? null : new Date(date) }) }
}

async function readRow(row: Screenshot): Promise<ReadScreenshot | null> {
  const image = await readScreenshotFile(row.file)
  const reading = image && readingOf(row.reading)
  if (!image || !reading) return null
  return {
    image: { uri: `data:image/jpeg;base64,${image.toString('base64')}`, width: row.width, height: row.height },
    crop: row.crop,
    marks: row.marks,
    reading,
  }
}

/**
 * The screenshot of a transaction, decrypted in memory: its address is the image itself (`data:`). Null when there is
 * none, and also when it cannot be read. No plain copy is written.
 */
export async function fetchScreenshot(db: AppDb, transactionId: number): Promise<ReadScreenshot | null> {
  const row = await fetchScreenshotRow(db, transactionId)
  if (!row) return null
  try {
    return await readRow(row)
  } catch (error) {
    console.warn('A screenshot could not be read', error)
    return null
  }
}

/** Takes the screenshot off its transaction, for good. The transaction stays. */
export async function removeScreenshot(db: AppDb, transactionId: number): Promise<void> {
  const file = await deleteScreenshotRow(db, transactionId)
  if (file) deleteScreenshotFile(file)
}

/** For an expense the user deleted, once that can't be undone any more. Does nothing for one that was brought back. */
export async function removeScreenshotOfDeleted(db: AppDb, transactionId: number): Promise<void> {
  const file = await deleteScreenshotRowOfDeleted(db, transactionId)
  if (file) deleteScreenshotFile(file)
}
