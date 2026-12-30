// Dev only, like read-image-file.ts: what the screen rosewallet://dev/keep-screenshot does. Jest runs Node's cipher and
// Node's files; here the phone's own store a picked image with an expense and read it back. Never import it from app code.
import { getDrizzleDb } from '@/services/database/db'
import { fetchScreenshotRow } from '@/services/database/screenshots-repository'
import { takeBackSpends } from '@/services/database/transactions-repository'
import { readText, shrinkImage } from '@/services/image-reader/image-reader'
import { removeScreenshotsOfGone } from '@/services/screenshots/clean-up-screenshots'
import { noBackupDirectory, SCREENSHOTS_FOLDER } from '@/services/screenshots/screenshot-folders'
import { fetchScreenshot, keepScreenshot, MAX_WIDTH } from '@/services/screenshots/screenshots'
import type { ReadScreenshot } from '@/types/screenshot'
import { generateSecret, getEncryptionSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { Buffer } from 'buffer'
import { Directory, File } from 'expo-file-system'
import crypto from 'react-native-quick-crypto'
import { copiesLeft, leaveCopy } from './read-image-file'

/** Short, and another one when one byte differs. */
export function digest(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(Buffer.from(bytes)).digest('hex').slice(0, 12)
}

/** Of the JPEG that is stored: the same image gives the same copy each time. */
async function digestOfCopy(uri: string): Promise<string> {
  const { path } = await shrinkImage(uri, { maxWidth: MAX_WIDTH })
  const copy = new File(`file://${path}`)
  try {
    return digest(await copy.bytes())
  } finally {
    copy.delete()
  }
}

/** Keeps the image with the expense, with its first line of several words as the merchant. Resolves to what should be read back. */
export async function keepImage(expenseId: number, uri: string): Promise<{ isKept: boolean; wentIn: string }> {
  const { width, height, lines } = await readText(uri)
  const wentIn = await digestOfCopy(uri)
  // The first line of a receipt can be the letter in a round picture.
  const line = lines.find(({ text }) => text.includes(' ')) ?? lines[0]
  const isKept = await keepScreenshot(getDrizzleDb(), expenseId, {
    image: { uri, width, height },
    crop: { x: 0, y: 0, width, height: Math.round(height / 2) },
    marks: { merchant: line?.box },
    reading: { merchant: line?.text, date: new Date() },
    app: 'unknown',
  })
  return { isKept, wentIn }
}

export interface KeptLook {
  screenshot: ReadScreenshot | null
  /** Of the image as it is read back. */
  cameOut?: string
  /** The size of its encrypted file. */
  kilobytes?: number
  /** How many files there are of all expenses, and how many plain copies. */
  files: number
  copies: number
}

export async function lookAtKept(expenseId: number): Promise<KeptLook> {
  const screenshot = await fetchScreenshot(getDrizzleDb(), expenseId)
  const row = await fetchScreenshotRow(getDrizzleDb(), expenseId)
  const folder = new Directory(noBackupDirectory(), SCREENSHOTS_FOLDER)
  const counts = { files: folder.exists ? folder.list().length : 0, copies: copiesLeft() }
  if (!screenshot || !row) return { screenshot: null, ...counts }
  const base64 = screenshot.image.uri.slice(screenshot.image.uri.indexOf(',') + 1)
  return {
    screenshot,
    cameOut: digest(Buffer.from(base64, 'base64')),
    kilobytes: Math.round(new File(folder, row.file).size / 1024),
    ...counts,
  }
}

/** The file is not what was written any more: as the phone's own storage could damage it. */
export async function damage(expenseId: number, how: 'one-byte' | 'cut-short' | 'gone'): Promise<void> {
  const row = await fetchScreenshotRow(getDrizzleDb(), expenseId)
  if (!row) throw new Error('No screenshot to damage')
  const file = new File(noBackupDirectory(), SCREENSHOTS_FOLDER, row.file)
  if (how === 'gone') return file.delete()
  const bytes = await file.bytes()
  if (how === 'one-byte') bytes[bytes.length >> 1] ^= 1
  await file.write(how === 'one-byte' ? bytes : bytes.slice(0, bytes.length >> 1))
}

/** What is read back with another secret. The app's own one is put back. */
export async function readWithOtherSecret(expenseId: number): Promise<string> {
  const secret = getEncryptionSecret()
  if (!secret) throw new Error('No secret')
  setEncryptionSecret(generateSecret())
  try {
    return (await fetchScreenshot(getDrizzleDb(), expenseId)) ? 'It was read' : 'Not read'
  } finally {
    setEncryptionSecret(secret)
  }
}

/** As Undo does after an Add: the expense is deleted for good. */
export async function takeBack(expenseId: number): Promise<void> {
  await takeBackSpends(getDrizzleDb(), [expenseId])
  await removeScreenshotsOfGone(getDrizzleDb())
}

/** What else Reset has to delete: a smaller copy, and an image that another app shared (#216). */
export async function leaveOtherImages(uri: string): Promise<void> {
  await leaveCopy(uri)
  const shared = noBackupDirectory().createDirectory('shared-images')
  await shared.createFile('left.image', null).write(await new File(uri).bytes())
}
