// Dev only, like keep-screenshot.ts: what the screen rosewallet://dev/keep-receipt does. Jest runs Node's cipher and Node's
// files; here the phone's own keep chosen files with an expense and read them back. Never import it from app code.
import { getDrizzleDb } from '@/services/database/db'
import { fetchReceiptRows } from '@/services/database/receipts-repository'
import { takeBackSpends } from '@/services/database/transactions-repository'
import { removeFilesOfGone } from '@/services/kept-files/kept-files'
import { closePdf, drawPage, pageAddress, sharpWidth } from '@/services/pdf/pdf-pages'
import { chooseFiles } from '@/services/receipts/choose-files'
import { createReceiptCopy, listReceiptCopies } from '@/services/receipts/receipt-copies'
import { deleteReceiptFiles, listReceiptFiles, receiptFileAddress } from '@/services/receipts/receipt-files'
import {
  fetchReceiptPhoto,
  fetchReceipts,
  keepReceipts,
  openReceiptPdf,
  ReceiptReadError,
  removeReceipt,
} from '@/services/receipts/receipts'
import { makeShareCopy, SHARED_RECEIPTS_FOLDER } from '@/services/receipts/share-copy'
import type { KeptReceipt } from '@/types/receipt'
import type { IncomingFile } from '@/types/receipt-file'
import type { KeepReceiptResult } from '@/types/receipt-store'
import { generateSecret, getEncryptionSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { Directory, File, Paths } from 'expo-file-system'
import { copiesLeft } from './read-image-file'

export interface LookedAtReceipt extends KeptReceipt {
  /** "photo, 1200 x 1600, 210 KB, small 14 KB" */
  line: string
}

export interface ReceiptsLook {
  receipts: LookedAtReceipt[]
  /** "Files: 4, copies: 0, shared: 0": of all expenses, plain ones that should be gone, and those made for sharing. */
  files: string
}

const kilobytes = (name: string) => {
  const { exists, size } = new File(receiptFileAddress(name))
  return exists ? `${Math.round((size ?? 0) / 1024)} KB` : 'gone'
}

export async function lookAtReceipts(expenseId: number): Promise<ReceiptsLook> {
  const receipts = await fetchReceipts(getDrizzleDb(), expenseId)
  const rows = await fetchReceiptRows(getDrizzleDb(), expenseId)
  const shared = new Directory(Paths.cache, SHARED_RECEIPTS_FOLDER)
  const copies = listReceiptCopies().length + copiesLeft()
  return {
    receipts: receipts.map((receipt, index) => {
      const { kind, width, height, pageCount, file, previewFile } = rows[index]
      const size = kind === 'pdf' ? `${pageCount} pages` : `${width} x ${height}`
      return { ...receipt, line: `${kind}, ${size}, ${kilobytes(file)}, small ${kilobytes(previewFile)}` }
    }),
    files: `Files: ${listReceiptFiles().length}, copies: ${copies}, shared: ${shared.exists ? shared.list().length : 0}`,
  }
}

const inWords = (results: KeepReceiptResult[]) =>
  results.map((result) => (result.status === 'kept' ? 'kept' : result.reason)).join(', ')

/** Read by Expo's native side, piece by piece: it differs when one byte does. */
const markOf = (uri: string) => new File(uri).md5?.slice(0, 12)

/** Has the user choose files, and keeps them. `Went in` is the mark of the last one. */
export async function chooseAndKeep(expenseId: number, maxBytes?: number): Promise<string> {
  const { files } = await chooseFiles(5)
  if (files.length === 0) return 'Nothing chosen'
  const wentIn = markOf(files[files.length - 1].uri)
  const started = Date.now()
  const results = await keepReceipts(getDrizzleDb(), expenseId, files, { maxBytes })
  return `${inWords(results)} in ${Date.now() - started} ms. Went in: ${wentIn}`
}

/** Keeps the file that is chosen twice, both at the same moment. */
export async function keepTwoAtOnce(expenseId: number): Promise<string> {
  const { files } = await chooseFiles(1)
  const keep = (file: IncomingFile) => keepReceipts(getDrizzleDb(), expenseId, [file])
  const results = await Promise.all([keep(files[0]), keep(files[0])])
  return inWords(results.flat().sort((a, b) => a.status.localeCompare(b.status)))
}

async function lastRow(expenseId: number) {
  const row = (await fetchReceiptRows(getDrizzleDb(), expenseId)).pop()
  if (!row) throw new Error('No receipt')
  return row
}

/** Opens the last one whole, as its screen will: the address of the photo, or of a PDF's last page. */
export async function openLast(expenseId: number): Promise<{ told: string; uri: string | null }> {
  const { id, kind } = await lastRow(expenseId)
  const started = Date.now()
  try {
    if (kind === 'photo') {
      const { uri } = await fetchReceiptPhoto(getDrizzleDb(), id)
      return { told: `Opened in ${Date.now() - started} ms`, uri }
    }
    const pdf = await openReceiptPdf(getDrizzleDb(), id)
    const told = `Opened ${pdf.pages.length} pages in ${Date.now() - started} ms`
    try {
      return { told, uri: pageAddress(await drawPage(pdf.id, pdf.pages.length - 1, sharpWidth(200))) }
    } finally {
      await closePdf(pdf.id)
    }
  } catch (error) {
    if (!(error instanceof ReceiptReadError)) throw error
    return { told: error.code, uri: null }
  }
}

/** What is said is the name of the copy, and the mark of its bytes. */
export async function shareLast(expenseId: number): Promise<string> {
  const { uri, name } = await makeShareCopy(getDrizzleDb(), (await lastRow(expenseId)).id)
  return `${name}. Came out: ${markOf(uri)}`
}

export async function removeFirst(expenseId: number): Promise<void> {
  const [first] = await fetchReceiptRows(getDrizzleDb(), expenseId)
  await removeReceipt(getDrizzleDb(), first.id)
}

/** The last one's file is not what was written any more: as the phone's own storage could damage it. */
export async function damageLast(
  expenseId: number,
  how: 'one-byte' | 'cut-short' | 'gone' | 'no-preview'
): Promise<void> {
  const { file: name, previewFile } = await lastRow(expenseId)
  if (how === 'gone') return deleteReceiptFiles([name])
  if (how === 'no-preview') return deleteReceiptFiles([previewFile])
  const file = new File(receiptFileAddress(name))
  const bytes = await file.bytes()
  if (how === 'one-byte') bytes[bytes.length >> 1] ^= 1
  await file.write(how === 'one-byte' ? bytes : bytes.slice(0, bytes.length >> 1))
}

/** What opening it says with another secret. The app's own one is put back. */
export async function openWithOtherSecret(expenseId: number): Promise<string> {
  const secret = getEncryptionSecret()
  if (!secret) throw new Error('No secret')
  setEncryptionSecret(generateSecret())
  try {
    return (await openLast(expenseId)).told
  } finally {
    setEncryptionSecret(secret)
  }
}

/** As Undo does after a scan or an Add: the expense is deleted for good. */
export async function takeBackWithReceipts(expenseId: number): Promise<void> {
  await takeBackSpends(getDrizzleDb(), [expenseId])
  await removeFilesOfGone(getDrizzleDb())
}

/** What else Reset has to delete: a plain copy, and one that was made for sharing. */
export async function leavePlainCopies(expenseId: number): Promise<void> {
  await createReceiptCopy('left').write('a receipt')
  await shareLast(expenseId)
}
