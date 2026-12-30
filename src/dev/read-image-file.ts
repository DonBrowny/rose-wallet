// Dev only, like seed-settings.ts: what the link rosewallet://dev/read-image does with an image. Never import it from
// app code.
import { ImageReadError } from '@/services/image-reader/image-read-error'
import { readText, shrinkImage } from '@/services/image-reader/image-reader'
import { IMAGE_COPIES_FOLDER, noBackupDirectory } from '@/services/screenshots/screenshot-folders'
import type { ImageReadErrorCode, ReadImage } from '@/types/read-image'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { Directory, File, Paths } from 'expo-file-system'

/**
 * In the app's files: where `pnpm device:read-image` puts an image, and finds what was read. Not in its cache, which
 * Android empties at any moment when the emulator is short of space.
 */
export const READ_IMAGE_FOLDER = 'read-image'
export const imageFileName = (run: string) => `${run}.image`
export const readingFileName = (run: string) => `${run}.json`

/** The width of the smaller copy that is made to try shrinkImage. */
export const COPY_WIDTH = 540

export interface ImageReading {
  /** How long the read took. */
  ms: number
  image?: ReadImage
  error?: { code: ImageReadErrorCode; message: string }
  /** The smaller copy, and how many lines can be read in it. */
  copy?: { width: number; height: number; lines: number }
}

/** Short, and another one when a character, a pixel of a box or a confidence differs. A flow compares two reads with it. */
export function readingMark(image: ReadImage): string {
  return murmurHash32(JSON.stringify(image))
}

async function readCopy(uri: string): Promise<ImageReading['copy']> {
  const { path, width, height } = await shrinkImage(uri, { maxWidth: COPY_WIDTH })
  try {
    const { lines } = await readText(path)
    return { width, height, lines: lines.length }
  } finally {
    new File(`file://${path}`).delete()
  }
}

/** How many smaller copies are left. The module empties the folder when the app starts. */
export function copiesLeft(): number {
  const folder = new Directory(noBackupDirectory(), IMAGE_COPIES_FOLDER)
  return folder.exists ? folder.list().length : 0
}

/** Makes a smaller copy and leaves it, as an app that is ended before it takes the copy does. */
export async function leaveCopy(uri: string): Promise<void> {
  await shrinkImage(uri, { maxWidth: COPY_WIDTH })
}

/** Reads an image, and a smaller copy of it. A named error is a result; anything else is a bug, and is thrown. */
export async function readImageFile(uri: string): Promise<ImageReading> {
  const started = Date.now()
  try {
    const image = await readText(uri)
    const ms = Date.now() - started
    return { ms, image, copy: await readCopy(uri) }
  } catch (error) {
    if (!(error instanceof ImageReadError)) throw error
    return { ms: Date.now() - started, error: { code: error.code, message: error.message } }
  }
}

/** Gives the work a copy of a picked file in the app's own storage, as a shared image will be, and deletes it after. */
export async function withOwnCopy<T>(pickedUri: string, work: (uri: string) => Promise<T>): Promise<T> {
  const folder = new Directory(Paths.document, READ_IMAGE_FOLDER)
  if (!folder.exists) folder.create()
  const copy = new File(folder, 'picked.image')
  copy.create({ overwrite: true })
  await copy.write(await new File(pickedUri).bytes())
  try {
    return await work(copy.uri)
  } finally {
    copy.delete()
  }
}

/** Reads the image that `pnpm device:read-image` has put into the app's files, and writes what was read beside it. */
export async function readImageOfRun(run: string): Promise<ImageReading> {
  // It becomes a file name.
  if (!/^[a-z0-9-]+$/.test(run)) throw new Error(`Not a run: "${run}".`)
  const folder = [Paths.document, READ_IMAGE_FOLDER] as const
  const reading = await readImageFile(new File(...folder, imageFileName(run)).uri)
  const file = new File(...folder, readingFileName(run))
  file.create({ overwrite: true })
  await file.write(JSON.stringify(reading))
  return reading
}
