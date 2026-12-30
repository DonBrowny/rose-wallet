import type { StoredReceipt } from '@/services/database/receipts-repository'
import { ImageReadError } from '@/services/image-reader/image-read-error'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { PdfError } from '@/services/pdf/pdf-error'
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import type { OpenPdf } from '@/types/pdf'
import type { ImageCopy, ImageLimits } from '@/types/read-image'
import type { CheckedFile } from '@/types/receipt-file'
import type { ReceiptRefusal } from '@/types/receipt-store'
import { encryptText } from '@/utils/crypto/secure-text'
import { deletePlainCopy } from './receipt-copies'
import { deleteReceiptFiles, newReceiptFile, receiptFileAddress, type ReceiptFiles } from './receipt-files'
import { sealBytes, SealedFileError, sealFile } from './sealed-files'

// From a file that came in to the two encrypted files of a receipt, with no row yet. receipts.ts gives it one.

/** 4 megapixels: a bill that fills a photo stays easy to read, and takes about 1 MB. */
const MAX_PIXELS = 4_000_000
/** Some phones draw no image that is higher than this. */
const MAX_SIDE = 4096
/**
 * But a long screenshot of an order would be so narrow then that nobody can read it, and it may be the only copy. So one
 * that would be narrower than this may be higher, up to the most that nearly every phone draws.
 */
const LEAST_WIDTH = 720
/** A phone may round a copy to a few pixels under or over the limit. */
const ROUNDING = 8
const MAX_SIDE_OF_LONG = 8192

/** Of the small picture: what a preview on Expense detail takes. A wide paper fills it by its height. */
const PREVIEW_WIDTH = 240
const MAX_PREVIEW_WIDTH = 4 * PREVIEW_WIDTH

/** A receipt could not be stored. Nothing of it is left. */
export class ReceiptStoreError extends Error {
  readonly reason: ReceiptRefusal

  constructor(reason: ReceiptRefusal, message: string) {
    super(message)
    this.name = 'ReceiptStoreError'
    this.reason = reason
  }
}

function reasonOf(error: unknown): ReceiptRefusal {
  const { code } = error as { code?: string }
  if (error instanceof PdfError) return code === 'NEEDS_PASSWORD' ? 'locked' : 'unreadable'
  if (error instanceof SealedFileError || error instanceof ImageReadError) {
    return code === 'NO_SPACE' ? 'phone-full' : 'unreadable'
  }
  // A bug, or the database. What the user is told is the nearest thing to it.
  console.warn('A receipt was not stored', error)
  return 'unreadable'
}

/**
 * Stores a file that checkFile() took in: encrypted, with its small picture, both whole when this resolves. The plain
 * file is gone in every case. `name` is what a PDF was called, for sharing it. Throws a ReceiptStoreError.
 *
 * What it gives has no row yet, and can wait for one as long as the app runs: give it to insertReceipt() and then to
 * finishReceiptFiles(), or to discardStoredReceipt(). When the app ends before that, the next start deletes the files.
 */
export async function storeReceipt({ uri, kind }: CheckedFile, name?: string): Promise<StoredReceipt> {
  const files = { file: newReceiptFile(), previewFile: newReceiptFile() }
  try {
    const paper = kind === 'pdf' ? await storePdf(uri, files) : await storePhoto(uri, files)
    const called = kind === 'pdf' && name ? encryptText(name) : null
    return { kind, ...files, ...paper, name: called, addedAt: new Date() }
  } catch (error) {
    discardStoredReceipt(files)
    throw new ReceiptStoreError(reasonOf(error), (error as Error).message)
  } finally {
    deletePlainCopy(uri)
  }
}

/** For one that gets no row after all. */
export function discardStoredReceipt({ file, previewFile }: ReceiptFiles): void {
  deleteReceiptFiles([file, previewFile])
}

type Paper = Pick<StoredReceipt, 'width' | 'height' | 'pageCount'>

/** Smaller, upright, and without what the camera wrote beside the picture, as the place where it was taken. */
async function storePhoto(uri: string, { file, previewFile }: ReceiptFiles): Promise<Paper> {
  return withSmaller(uri, { maxPixels: MAX_PIXELS, maxSide: MAX_SIDE }, async (copy) => {
    const isAtLimit = Math.max(copy.width, copy.height) >= MAX_SIDE - ROUNDING
    const isNarrowed = isAtLimit && Math.min(copy.width, copy.height) < LEAST_WIDTH
    if (!isNarrowed) return sealPhoto(copy)
    return withSmaller(uri, { maxPixels: MAX_PIXELS, maxSide: MAX_SIDE_OF_LONG }, sealPhoto)
  })

  async function sealPhoto(copy: ImageCopy): Promise<Paper> {
    await sealFile(copy.path, receiptFileAddress(file))
    await sealPhotoPreview(copy, previewFile)
    return { width: copy.width, height: copy.height, pageCount: 1 }
  }
}

/** As it is. */
function storePdf(uri: string, { file, previewFile }: ReceiptFiles): Promise<Paper> {
  return withOpenPdf(uri, async (pdf) => {
    await sealPdfPreview(pdf, previewFile)
    await sealFile(uri, receiptFileAddress(file))
    const [{ width, height }] = pdf.pages
    return { width, height, pageCount: pdf.pages.length }
  })
}

/** The plain file goes with it: when it is closed, and also when it can't be opened. */
export async function withOpenPdf<T>(uri: string, work: (pdf: OpenPdf) => Promise<T>): Promise<T> {
  const pdf = await openPdf(uri)
  try {
    return await work(pdf)
  } finally {
    // The work is done or has failed, whatever this says.
    await closePdf(pdf.id).catch((error) => console.warn('A PDF was not closed', error))
  }
}

/** The smaller copy is a plain one, and is deleted once the work is done. */
async function withSmaller<T>(uri: string, limits: ImageLimits, work: (copy: ImageCopy) => Promise<T>): Promise<T> {
  const copy = await shrinkImage(uri, limits)
  try {
    return await work(copy)
  } finally {
    deletePlainCopy(`file://${copy.path}`)
  }
}

const previewWidth = ({ width, height }: { width: number; height: number }) =>
  Math.round(Math.min(MAX_PREVIEW_WIDTH, PREVIEW_WIDTH * Math.max(1, width / height)))

/** The small picture of a photo that is a plain file for the moment. */
export async function sealPhotoPreview(photo: ImageCopy, previewFile: string): Promise<void> {
  await withSmaller(photo.path, { maxWidth: previewWidth(photo) }, (small) =>
    sealFile(small.path, receiptFileAddress(previewFile))
  )
}

/** The small picture of a PDF that is open: its first page. */
export async function sealPdfPreview({ id, pages }: OpenPdf, previewFile: string): Promise<void> {
  const { jpeg } = await drawPage(id, 0, previewWidth(pages[0]))
  await sealBytes(jpeg, receiptFileAddress(previewFile))
}
