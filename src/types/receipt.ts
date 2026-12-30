import type { Expense } from './expense'

/** A photo is any image the user took or chose. */
export type ReceiptKind = 'photo' | 'pdf'

export interface ReceiptImage {
  /** A file, or the image itself as `data:image/jpeg;base64,…`: what is kept is decrypted in memory. */
  uri: string
  /** In pixels. */
  width: number
  height: number
}

/** A receipt as its small picture shows it. */
export interface ReceiptPreview {
  id: number
  kind: ReceiptKind
  /** The photo, or a PDF's first page, small. Null until it is read: its place is then a skeleton. */
  image: ReceiptImage | null
}

/** A receipt that is kept with an expense. */
export interface KeptReceipt extends ReceiptPreview {
  addedAt: Date
}

/** A photo is one page. Only the shape of the page counts here, so any unit does. */
export interface ReceiptPage {
  width: number
  height: number
  /** The page, drawn. Left out until it is: the page is then a skeleton of its own size. */
  uri?: string
}

/** What lies on the table of an opened receipt. */
export type ReceiptPaper =
  | { status: 'loading' }
  /** Its file can't be read this time. */
  | { status: 'failed' }
  | { status: 'ready'; pages: ReceiptPage[] }

/** Why a receipt could not be kept, removed or shared. */
export type ReceiptProblem =
  /** How many files are over MAX_RECEIPT_MB. */
  | { kind: 'too-large'; count: number }
  /** No image and no PDF. */
  | { kind: 'unsupported' }
  /** A PDF that needs a password. */
  | { kind: 'locked' }
  | { kind: 'unreadable' }
  /** More were chosen than fit: this many were kept. */
  | { kind: 'too-many'; kept: number }
  | { kind: 'phone-full' }
  | { kind: 'no-camera' }
  | { kind: 'not-removed' }
  | { kind: 'not-shared' }

/** An expense in the list of receipts. */
export interface ExpenseWithReceipts extends Expense {
  receiptCount: number
}
