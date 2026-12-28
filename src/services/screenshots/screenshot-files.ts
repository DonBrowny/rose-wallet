import { encryptBytes, tryDecryptBytes } from '@/utils/crypto/secure-bytes'
import type { Buffer } from 'buffer'
import { Directory, File } from 'expo-file-system'
import crypto from 'react-native-quick-crypto'
import { noBackupDirectory, SCREENSHOTS_FOLDER } from './screenshot-folders'

// The encrypted files. Each goes by a random name: its row in the table says what it is.

/** Files whose row may still come. This process writes them now, so the clean-up leaves them alone. */
const unfinished = new Set<string>()

function folder(): Directory {
  return new Directory(noBackupDirectory(), SCREENSHOTS_FOLDER)
}

function screenshotFile(name: string): File {
  return new File(folder(), name)
}

/**
 * Encrypts an image into a file of its own, whole or not at all, and has `work` make its row. The file stays when
 * `work` resolves to true. Resolves to what `work` does.
 */
export async function withNewScreenshotFile(
  image: Uint8Array,
  work: (name: string) => Promise<boolean>
): Promise<boolean> {
  const name = crypto.randomBytes(16).toString('hex')
  let isKept = false
  unfinished.add(name)
  try {
    const encrypted = encryptBytes(image)
    // Outside the app's files and cache, Expo makes a new folder or file only from the folder that is there.
    if (!folder().exists) noBackupDirectory().createDirectory(SCREENSHOTS_FOLDER)
    const file = folder().createFile(name, null)
    await file.write(encrypted)
    // Expo does not say when only a part of the bytes was written, as when the space runs out: write() resolves then too.
    if (file.size !== encrypted.length) {
      throw new Error(`Only ${file.size} of ${encrypted.length} bytes of a screenshot were written`)
    }
    isKept = await work(name)
    return isKept
  } finally {
    if (!isKept) deleteScreenshotFile(name)
    unfinished.delete(name)
  }
}

/**
 * The image. Null when it can never be read again: the file is gone, or its bytes were read and cannot be decrypted.
 * Throws when it only could not be read this time, as with too little memory.
 */
export async function readScreenshotFile(name: string): Promise<Buffer | null> {
  const file = screenshotFile(name)
  let bytes: Uint8Array
  try {
    bytes = await file.bytes()
  } catch (error) {
    if (!file.exists) return null
    throw error
  }
  return tryDecryptBytes(bytes)
}

export function hasScreenshotFile(name: string): boolean {
  return screenshotFile(name).exists
}

/** One that cannot be deleted now goes at the next start, once it has no row. */
export function deleteScreenshotFile(name: string): void {
  const file = screenshotFile(name)
  try {
    if (file.exists) file.delete()
  } catch (error) {
    console.warn('A screenshot could not be deleted', error)
  }
}

/** The names of all files. */
export function listScreenshotFiles(): string[] {
  return folder().exists
    ? folder()
        .list()
        .map(({ uri }) => uri.replace(/\/$/, '').split('/').pop() as string)
    : []
}

export function isUnfinished(name: string): boolean {
  return unfinished.has(name)
}
