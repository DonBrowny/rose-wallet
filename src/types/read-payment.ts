import type { ImageBox } from './read-image'
import type { ScreenshotMarks, ScreenshotReading } from './screenshot'

/** The app whose receipt it is, by the names that are stored with a screenshot (#219). */
export type PaymentApp = 'gpay' | 'bhim' | 'unknown'

export type PaymentStatus = 'completed' | 'failed' | 'pending'

export type PaymentDirection = 'paid' | 'received'

/**
 * What keeps Rose from being sure. `amount`, `merchant` and `date` are there when the value is missing and also when it
 * is only a good guess. `layout`: not the image that the app's own Share makes, as every real sample is.
 */
export type PaymentDoubt = 'app' | 'layout' | 'amount' | 'merchant' | 'date' | 'status' | 'direction'

/** A payment found in the text of an image. What could not be read is null. */
export interface ReadPayment {
  app: PaymentApp
  /** In rupees. */
  amount: number | null
  /** The other side of the payment, as the receipt writes the name: for money received, who sent it. */
  merchant: string | null
  /** The day at noon when the receipt shows no time that could be read. */
  date: Date | null
  status: PaymentStatus | null
  direction: PaymentDirection | null
  /** In the form of `transactions.ref_number`. */
  reference: string | null
  /** The user's own bank and the last digits of the account. */
  bank: string | null
  account: string | null
  /** Where each value is. The status only when it is why this is no expense: failed, pending or received. */
  marks: ScreenshotMarks
  /** The part of the image that holds the marks, with room around them. As wide as the image. */
  crop: ImageBox
  /** The same values, for TalkBack. */
  reading: ScreenshotReading
  /** Empty when Rose is sure. */
  doubts: PaymentDoubt[]
  /** Whether Rose may add it without asking, as far as the receipt goes. */
  isSure: boolean
}
