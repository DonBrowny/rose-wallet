import type { Receipt } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import {
  countReceipts,
  deleteReceiptRows,
  deleteReceiptRowsOfDeleted,
  fetchReceiptRow,
  fetchReceiptRows,
  insertReceipt,
  replacePreviewFile,
  type StoredReceipt,
} from '@/services/database/receipts-repository'
import { openPdf } from '@/services/pdf/pdf-pages'
import type { OpenPdf } from '@/types/pdf'
import type { KeptReceipt, ReceiptImage } from '@/types/receipt'
import type { CheckedFile, IncomingFile, ReceiptFileErrorCode } from '@/types/receipt-file'
import type { KeepReceiptResult, ReceiptReadErrorCode, ReceiptRefusal, RefusedReceipt } from '@/types/receipt-store'
import { MAX_RECEIPT_BYTES, MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { checkFile } from './check-file'
import { deletePlainCopy, newReceiptCopyAddress } from './receipt-copies'
import { ReceiptFileError } from './receipt-file-error'
import { deleteReceiptFiles, finishReceiptFiles, newReceiptFile, receiptFileAddress } from './receipt-files'
import { openSealed, openSealedToFile, SealedFileError } from './sealed-files'
import {
  discardStoredReceipt,
  ReceiptStoreError,
  sealPdfPreview,
  sealPhotoPreview,
  storeReceipt,
  withOpenPdf,
} from './store-receipt'

// The receipts of an expense: rows in `receipts`, and two encrypted files for each. The files are always written before
// the row and deleted after it, so what is cut short leaves files without a row, which cleanUpReceipts deletes.

const REFUSALS: Record<ReceiptFileErrorCode, ReceiptRefusal> = {
  TOO_LARGE: 'too-large',
  NOT_IMAGE_OR_PDF: 'unsupported',
  UNREADABLE: 'unreadable',
  NO_SPACE: 'phone-full',
  FORBIDDEN_ADDRESS: 'unreadable',
  // Not of a file.
  NO_CAMERA_APP: 'unreadable',
}

const refused = (reason: ReceiptRefusal): RefusedReceipt => ({ status: 'refused', reason })

export interface KeepReceiptsOptions {
  /** Called after each file, before the next one is looked at. */
  onResult?: (result: KeepReceiptResult, index: number) => void
  /** In place of the app's own limit, for a flow. */
  maxBytes?: number
}

/**
 * How long a chosen file may take to arrive. A cloud app fetches it first, and may never give it: Android sets no limit
 * and says nothing. A file of 50 MB comes in this time at 3.5 Mbit/s.
 */
export const FILE_ARRIVES_WITHIN = 2 * 60 * 1000

/**
 * Keeps photos and chosen files with an expense, whatever brought it, one after another and in this order. It never
 * throws: each file has a result, and one that is refused stops no other. One that does not arrive in time can't be read.
 */
export async function keepReceipts(
  db: AppDb,
  expenseId: number,
  files: readonly IncomingFile[],
  { onResult, maxBytes = MAX_RECEIPT_BYTES }: KeepReceiptsOptions = {}
): Promise<KeepReceiptResult[]> {
  const results: KeepReceiptResult[] = []
  for (const [index, file] of files.entries()) {
    const result = await keepIncoming(db, expenseId, file, maxBytes)
    results.push(result)
    onResult?.(result, index)
  }
  return results
}

async function keepIncoming(
  db: AppDb,
  expenseId: number,
  file: IncomingFile,
  maxBytes: number
): Promise<KeepReceiptResult> {
  const checked = await takeIn(file, maxBytes)
  return 'status' in checked ? checked : keepCheckedFile(db, expenseId, checked, file.name)
}

/** checkFile(), which may take FILE_ARRIVES_WITHIN. */
async function takeIn(file: IncomingFile, maxBytes: number): Promise<CheckedFile | RefusedReceipt> {
  try {
    return await inTime(checkFile(file, maxBytes))
  } catch (error) {
    if (!(error instanceof ReceiptFileError)) console.warn('A file was not checked', error)
    return refused(error instanceof ReceiptFileError ? REFUSALS[error.code] : 'unreadable')
  }
}

/** A receipt whose files are written, for an expense that is not saved yet. */
export type StoreReceiptResult = { status: 'stored'; stored: StoredReceipt } | RefusedReceipt

export interface StoreReceiptOptions {
  /** In place of the app's own limit, for a flow. */
  maxBytes?: number
  /** Asked before each step. False when the form is gone: the file is then `expense-gone`, and nothing of it is left. */
  isWanted?: () => boolean
}

/**
 * Stores a photo or a chosen file with no row, as storeReceipt() does, and never throws. One that does not arrive in time
 * can't be read. Give what it stores to keepStoredReceipt(), or write its row together with its expense's.
 */
export async function storeIncoming(
  file: IncomingFile,
  { maxBytes = MAX_RECEIPT_BYTES, isWanted = () => true }: StoreReceiptOptions = {}
): Promise<StoreReceiptResult> {
  if (!isWanted()) {
    // A photo is a plain copy already. A chosen file belongs to another app until it is checked.
    if (file.uri.startsWith('file://')) deletePlainCopy(file.uri)
    return refused('expense-gone')
  }
  const checked = await takeIn(file, maxBytes)
  if ('status' in checked) return checked
  if (!isWanted()) {
    deletePlainCopy(checked.uri)
    return refused('expense-gone')
  }
  try {
    return { status: 'stored', stored: await storeReceipt(checked, file.name) }
  } catch (error) {
    if (error instanceof ReceiptStoreError) return refused(error.reason)
    console.warn('A receipt was not stored', error)
    return refused('unreadable')
  }
}

/** The file, or UNREADABLE when it takes too long. One that comes after that is deleted: its place is gone. */
async function inTime(arrival: Promise<CheckedFile>): Promise<CheckedFile> {
  let timer: ReturnType<typeof setTimeout> | undefined
  let isLate = false
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      isLate = true
      reject(new ReceiptFileError('UNREADABLE', 'The file did not arrive'))
    }, FILE_ARRIVES_WITHIN)
  })
  arrival.then(
    ({ uri }) => {
      if (isLate) deletePlainCopy(uri)
    },
    () => {}
  )
  try {
    return await Promise.race([arrival, deadline])
  } finally {
    clearTimeout(timer)
  }
}

/** Keeps what checkFile() gave, with the name it was chosen by. The plain copy is gone after it, kept or not. */
export async function keepCheckedFile(
  db: AppDb,
  expenseId: number,
  checked: CheckedFile,
  name?: string
): Promise<KeepReceiptResult> {
  try {
    // Before the work, which insertReceipt() would then throw away. It counts again.
    if ((await countReceipts(db, [expenseId])) >= MAX_RECEIPTS) return refused('no-room')
    return await keepStoredReceipt(db, expenseId, await storeReceipt(checked, name))
  } catch (error) {
    if (error instanceof ReceiptStoreError) return refused(error.reason)
    console.warn('A receipt was not kept', error)
    return refused('unreadable')
  } finally {
    deletePlainCopy(checked.uri)
  }
}

/** Gives a receipt whose files are written its row, after the others of the expense. When it gets none, they go. */
export async function keepStoredReceipt(
  db: AppDb,
  expenseId: number,
  stored: StoredReceipt
): Promise<KeepReceiptResult> {
  let id: number | null = null
  try {
    id = await insertReceipt(db, expenseId, stored)
    if (id === null) return refused((await countReceipts(db, [expenseId])) >= MAX_RECEIPTS ? 'no-room' : 'expense-gone')
  } catch (error) {
    console.warn('A receipt was not kept', error)
    return refused('unreadable')
  } finally {
    if (id === null) discardStoredReceipt(stored)
    else finishReceiptFiles([stored.file, stored.previewFile])
  }
  return { status: 'kept', receipt: await withPreview(db, { ...stored, id }) }
}

/** The small picture of a receipt that has no row yet. Null when it can't be read: its place is then a skeleton. */
export async function readStoredPreview({ previewFile, width, height }: StoredReceipt): Promise<ReceiptImage | null> {
  try {
    return { uri: asAddress(await openSealed(receiptFileAddress(previewFile))), width, height }
  } catch (error) {
    console.warn('The small picture of a receipt could not be read this time', error)
    return null
  }
}

/** The receipts of an expense in their order, each with its small picture in memory. No whole receipt is read. */
export async function fetchReceipts(db: AppDb, expenseId: number): Promise<KeptReceipt[]> {
  const rows = await fetchReceiptRows(db, expenseId)
  return Promise.all(rows.map((row) => withPreview(db, row)))
}

type Previewed = Pick<Receipt, 'id' | 'kind' | 'file' | 'previewFile' | 'width' | 'height' | 'addedAt'>

/** The size is that of the whole one, whose shape the small picture has. */
async function withPreview(db: AppDb, receipt: Previewed): Promise<KeptReceipt> {
  const { id, kind, width, height, addedAt } = receipt
  const uri = await readPreview(db, receipt)
  return { id, kind, image: uri === null ? null : { uri, width, height }, addedAt }
}

const asAddress = (base64: string) => `data:image/jpeg;base64,${base64}`

/** Null when it can't be read. When it never can be again, it is made anew from the receipt. */
async function readPreview(db: AppDb, receipt: Previewed): Promise<string | null> {
  try {
    return asAddress(await openSealed(receiptFileAddress(receipt.previewFile)))
  } catch (error) {
    if ((error as SealedFileError).code !== 'LOST') {
      console.warn('The small picture of a receipt could not be read this time', error)
      return null
    }
  }
  try {
    return await remakePreview(db, receipt)
  } catch (error) {
    console.warn('The small picture of a receipt could not be made again', error)
    return null
  }
}

async function remakePreview(db: AppDb, { id, kind, file, previewFile, ...size }: Previewed): Promise<string | null> {
  const remade = newReceiptFile()
  const copy = newReceiptCopyAddress()
  let isInPlace = false
  try {
    await openSealedToFile(receiptFileAddress(file), copy)
    if (kind === 'pdf') await withOpenPdf(copy, (pdf) => sealPdfPreview(pdf, remade))
    else await sealPhotoPreview({ path: copy.replace('file://', ''), ...size }, remade)
    const uri = asAddress(await openSealed(receiptFileAddress(remade)))
    isInPlace = await replacePreviewFile(db, id, previewFile, remade)
    return uri
  } finally {
    deletePlainCopy(copy)
    if (isInPlace) finishReceiptFiles([remade])
    deleteReceiptFiles([isInPlace ? previewFile : remade])
  }
}

/** A receipt could not be read. It is still there, unless it says LOST. */
export class ReceiptReadError extends Error {
  readonly code: ReceiptReadErrorCode

  constructor(code: ReceiptReadErrorCode, message: string) {
    super(message)
    this.name = 'ReceiptReadError'
    this.code = code
  }
}

/** Has `work` read a receipt. Throws a ReceiptReadError, also when there is no such receipt. */
export async function readReceipt<T>(db: AppDb, id: number, work: (receipt: Receipt) => Promise<T>): Promise<T> {
  const receipt = await fetchReceiptRow(db, id)
  if (!receipt) throw new ReceiptReadError('LOST', 'There is no such receipt')
  try {
    return await work(receipt)
  } catch (error) {
    const code = error instanceof SealedFileError ? error.code : 'FAILED'
    throw new ReceiptReadError(code, (error as Error).message)
  }
}

/** A photo, whole and in memory: no plain copy is written. Throws a ReceiptReadError. */
export function fetchReceiptPhoto(db: AppDb, id: number): Promise<ReceiptImage> {
  return readReceipt(db, id, async ({ kind, file, width, height }) => {
    if (kind !== 'photo') throw new Error('This receipt is a PDF')
    return { uri: asAddress(await openSealed(receiptFileAddress(file))), width, height }
  })
}

/**
 * Opens a PDF for drawPage(). It is a plain file for as long as it is open: give it to closePdf(), which deletes that.
 * Throws a ReceiptReadError.
 */
export function openReceiptPdf(db: AppDb, id: number): Promise<OpenPdf> {
  return readReceipt(db, id, async ({ kind, file }) => {
    if (kind !== 'pdf') throw new Error('This receipt is a photo')
    const copy = newReceiptCopyAddress()
    await openSealedToFile(receiptFileAddress(file), copy)
    return openPdf(copy)
  })
}

/** Takes one receipt off its expense, for good. The expense stays, and so does the order of the others. */
export async function removeReceipt(db: AppDb, id: number): Promise<void> {
  deleteReceiptFiles(await deleteReceiptRows(db, [id]))
}

/** For an expense the user deleted, once that can't be undone any more. Does nothing for one that was brought back. */
export async function removeReceiptsOfDeleted(db: AppDb, expenseId: number): Promise<void> {
  deleteReceiptFiles(await deleteReceiptRowsOfDeleted(db, expenseId))
}
