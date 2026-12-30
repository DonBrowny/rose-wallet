// Dev only, like read-image-file.ts: what the link rosewallet://dev/draw-pdf does with a PDF. Never import it from app
// code.
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import { PdfError } from '@/services/pdf/pdf-error'
import { createReceiptCopy } from '@/services/receipts/receipt-copies'
import type { DrawnPage, OpenPdf } from '@/types/pdf'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { Buffer } from 'buffer'
import * as DocumentPicker from 'expo-document-picker'
import { Directory, File, Paths } from 'expo-file-system'

/** The width of the picture that has a mark. Small, because the expected pictures are committed. */
export const MARKED_WIDTH = 480

/** Where the last marked picture is kept in the app's files, to be recorded (.maestro/files/receipts/README.md). */
export const PICTURE_FOLDER = 'draw-pdf'
export const PICTURE_FILE = 'page.jpg'

/** Short, and another one when one byte of the picture differs. A spec ties it to the picture that is expected. */
export function pageMark(jpeg: Uint8Array): string {
  return murmurHash32(Buffer.from(jpeg).toString('latin1'))
}

export interface PickedPdf {
  pdf: OpenPdf
  /** How long it took to open. */
  ms: number
}

/** Has the user pick a file, and opens a plain copy of it. Null when none was picked. */
export async function openPicked(): Promise<PickedPdf | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: false })
  if (picked.canceled) return null
  const copy = createReceiptCopy(`${Date.now()}.pdf`)
  await copy.write(await new File(picked.assets[0].uri).bytes())
  const started = Date.now()
  const pdf = await openPdf(copy.uri)
  return { pdf, ms: Date.now() - started }
}

async function keepPicture(jpeg: Uint8Array): Promise<void> {
  const folder = new Directory(Paths.document, PICTURE_FOLDER)
  if (!folder.exists) folder.create()
  const file = new File(folder, PICTURE_FILE)
  file.create({ overwrite: true })
  await file.write(jpeg)
}

/** Draws the first page small, and keeps the picture. */
export async function drawMarked({ id }: OpenPdf): Promise<DrawnPage> {
  const drawn = await drawPage(id, 0, MARKED_WIDTH)
  await keepPicture(drawn.jpeg)
  return drawn
}

/** Asks for the first and the last page at once, says what mark each has, and keeps the picture of the last. */
export async function drawTwoAtOnce({ id, pages }: OpenPdf): Promise<string> {
  const two = await Promise.all([0, pages.length - 1].map((page) => drawPage(id, page, MARKED_WIDTH)))
  await keepPicture(two[1].jpeg)
  return two.map(({ jpeg }) => pageMark(jpeg)).join(' and ')
}

/** Draws every page, one after another, and keeps none. */
export async function drawAll({ id, pages }: OpenPdf, width: number): Promise<number> {
  for (let page = 0; page < pages.length; page++) await drawPage(id, page, width)
  return pages.length
}

/** Asks for every page at once, and closes the PDF while the first ones are drawn. */
export async function closeWhileDrawing({ id, pages }: OpenPdf, width: number): Promise<string> {
  const asked = Promise.allSettled(pages.map((_, page) => drawPage(id, page, width)))
  await new Promise((resolve) => setTimeout(resolve, 300))
  await closePdf(id)
  const results = await asked
  const drawn = results.filter(({ status }) => status === 'fulfilled').length
  const closed = results.filter(
    (result) => result.status === 'rejected' && errorCode(result.reason) === 'CLOSED'
  ).length
  return `Drawn ${drawn}, closed ${closed}, other ${pages.length - drawn - closed}`
}

/** The name of a PdfError. Anything else is a bug, and is thrown. */
export function errorCode(error: unknown): string {
  if (error instanceof PdfError) return error.code
  throw error
}
