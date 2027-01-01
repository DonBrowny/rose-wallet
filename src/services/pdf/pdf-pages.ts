import type { DrawnPage, OpenPdf, PdfErrorCode } from '@/types/pdf'
import { Buffer } from 'buffer'
import { requireOptionalNativeModule } from 'expo'
import { PixelRatio } from 'react-native'
import { PdfError } from './pdf-error'

interface RosePdf {
  openPdf: (path: string) => Promise<OpenPdf>
  drawPage: (id: string, page: number, width: number) => Promise<DrawnPage>
  closePdf: (id: string) => Promise<void>
}

const CODES: readonly string[] = [
  'NEEDS_PASSWORD',
  'DAMAGED',
  'NO_SUCH_PAGE',
  'CLOSED',
  'READ_FAILED',
] satisfies PdfErrorCode[]

const isPdfErrorCode = (code: string | undefined): code is PdfErrorCode => CODES.includes(code ?? '')

/** Android only, and only in a build made since #253. */
function nativePdf(): RosePdf | null {
  return requireOptionalNativeModule<RosePdf>('RosePdf')
}

/** Whether this build can draw pages. */
export function isAvailable(): boolean {
  return nativePdf() !== null
}

async function withPdf<T>(work: (pdf: RosePdf) => Promise<T>): Promise<T> {
  const pdf = nativePdf()
  if (!pdf) throw new PdfError('READ_FAILED', 'This build cannot draw pages')
  try {
    return await work(pdf)
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string }
    throw new PdfError(isPdfErrorCode(code) ? code : 'READ_FAILED', message ?? 'The file was not read')
  }
}

/**
 * Opens a PDF (modules/rose-pdf) and gives the size of each page. Nothing is drawn yet.
 *
 * `path` is a plain copy in the folder of plain copies (receipt-copies.ts), as a path or a file:// address, and belongs
 * to this module from now on: closePdf() deletes it, and so does this function when it throws. Whoever needs its bytes
 * reads them before the PDF is closed. A file anywhere else is refused, and stays. Throws a PdfError.
 */
export function openPdf(path: string): Promise<OpenPdf> {
  return withPdf((pdf) => pdf.openPdf(path))
}

/**
 * Draws one page on white, `width` pixels wide. The first page is 0. The picture is smaller than that above 2,160 pixels
 * of width or 8 million in all, as for a very long page: read its size from the result. Pages are drawn one at a
 * time, however many are asked for at once. Throws a PdfError.
 */
export function drawPage(id: string, page: number, width: number): Promise<DrawnPage> {
  return withPdf((pdf) => pdf.drawPage(id, page, width))
}

/**
 * Closes a PDF and deletes its plain copy: both are done when this resolves. A page that is being drawn is finished
 * first, and those that still wait throw CLOSED. A PDF that is closed already is no error.
 */
export function closePdf(id: string): Promise<void> {
  return withPdf((pdf) => pdf.closePdf(id))
}

/** The width to draw a page with that is shown `width` dp wide: it stays sharp when the user makes it twice as large. */
export function sharpWidth(width: number): number {
  return 2 * PixelRatio.getPixelSizeForLayoutSize(width)
}

/** The picture as an address for an Image: it is in the address itself, and no file. */
export function pageAddress({ jpeg }: DrawnPage): string {
  return `data:image/jpeg;base64,${Buffer.from(jpeg).toString('base64')}`
}
