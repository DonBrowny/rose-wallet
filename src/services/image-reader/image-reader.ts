import type { ImageCopy, ImageLimits, ImageLine, ImageReadErrorCode, ImageWord, ReadImage } from '@/types/read-image'
import { covering } from '@/utils/screenshot/covering'
import { requireOptionalNativeModule } from 'expo'
import { ImageReadError } from './image-read-error'
import { orderLines } from './order-lines'

interface RoseTextReader {
  readText: (path: string) => Promise<ReadImage>
  shrinkImage: (
    path: string,
    maxWidth: number | null,
    maxPixels: number | null,
    maxSide: number | null
  ) => Promise<ImageCopy>
}

/** Those that say more than READ_FAILED does. */
const isNamed = (code: string | undefined): code is ImageReadErrorCode => code === 'NOT_AN_IMAGE' || code === 'NO_SPACE'

/** Android only, and only in a build made since #217. */
function nativeReader(): RoseTextReader | null {
  return requireOptionalNativeModule<RoseTextReader>('RoseTextReader')
}

/** Whether this build can read images. */
export function isAvailable(): boolean {
  return nativeReader() !== null
}

async function withReader<T>(work: (reader: RoseTextReader) => Promise<T>): Promise<T> {
  const reader = nativeReader()
  if (!reader) throw new ImageReadError('READ_FAILED', 'This build cannot read images')
  try {
    return await work(reader)
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string }
    throw new ImageReadError(isNamed(code) ? code : 'READ_FAILED', message ?? 'The image was not read')
  }
}

function coveringItsCharacters(word: ImageWord): ImageWord {
  return { ...word, box: covering([word.box, ...word.characters.map((character) => character.box)]) }
}

function coveringItsWords(line: ImageLine): ImageLine {
  const words = line.words.map(coveringItsCharacters)
  return { ...line, words, box: covering([line.box, ...words.map((word) => word.box)]) }
}

/**
 * The text of an image, read on the phone (modules/rose-text-reader), with the place of each line, word and
 * character, and how sure the model is of each. `path` is a file in the app's own storage, as a path or a file://
 * address. It gives everything or throws an ImageReadError; an image without text is a read with no lines. Latin script
 * only.
 */
export async function readText(path: string): Promise<ReadImage> {
  const { width, height, lines } = await withReader((reader) => reader.readText(path))
  return { width, height, lines: orderLines(lines.map(coveringItsWords)) }
}

/**
 * A JPEG copy of an image, upright and within `limits`, in the app's own storage: move it or delete it. The next start of
 * the app deletes it. An image that is within them keeps its size, and a very large one is opened at a smaller size,
 * never whole. Throws an ImageReadError, as readText does.
 */
export function shrinkImage(path: string, { maxWidth, maxPixels, maxSide }: ImageLimits): Promise<ImageCopy> {
  return withReader((reader) => reader.shrinkImage(path, maxWidth ?? null, maxPixels ?? null, maxSide ?? null))
}
