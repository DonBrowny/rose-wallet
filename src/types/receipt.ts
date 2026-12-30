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
  /**
   * How many files it is about. `too-large`: over MAX_RECEIPT_MB. `unsupported`: no image and no PDF. `locked`: a PDF
   * that needs a password.
   */
  | { kind: 'too-large' | 'unsupported' | 'locked' | 'unreadable' | 'phone-full'; count: number }
  /** More were chosen than fit: the first `room` were taken. `kept` are kept by now, `waiting` are not stored yet. */
  | { kind: 'too-many'; room: number; kept: number; waiting?: number }
  /** The expense, or the form of a new one, had as many as it can by then: `count` are not kept. */
  | { kind: 'no-room'; count: number }
  | { kind: 'no-camera' }
  | { kind: 'not-removed' }
  | { kind: 'not-shared' }

/** An expense in the list of receipts. */
export interface ExpenseWithReceipts extends Expense {
  receiptCount: number
}
