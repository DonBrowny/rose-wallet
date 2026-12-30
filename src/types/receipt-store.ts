import type { KeptReceipt, ReceiptProblem } from './receipt'

/**
 * Why a file is not kept with an expense. The first five are what the user is told (ReceiptProblem).
 * - `no-room`: the expense has as many as it can.
 * - `expense-gone`: it was deleted for good in the meantime.
 */
export type ReceiptRefusal =
  | Extract<ReceiptProblem['kind'], 'too-large' | 'unsupported' | 'locked' | 'unreadable' | 'phone-full'>
  | 'no-room'
  | 'expense-gone'

export type KeepReceiptResult = { status: 'kept'; receipt: KeptReceipt } | { status: 'refused'; reason: ReceiptRefusal }

/**
 * LOST: it can never be read again, or there is no such receipt. NO_SPACE: a plain copy of it had to be made, and the
 * phone has no room for that. FAILED: not this time, as with too little memory. Try again can help.
 */
export type ReceiptReadErrorCode = 'LOST' | 'NO_SPACE' | 'FAILED'

/** A plain copy that another app may read. */
export interface ReceiptShareCopy {
  /** A `file://` address in the cache. */
  uri: string
  /** "Receipt Kaveri Electronics 12 Dec 2026.jpg", or the name a PDF came with. */
  name: string
  mimeType: 'image/jpeg' | 'application/pdf'
}
