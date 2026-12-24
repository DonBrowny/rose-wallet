import type { TransactionType } from '@/db/schema'

/** A transaction parsed from an SMS body — not yet persisted or merchant-canonicalized. */
export interface ExtractedTxn {
  smsId: number
  amount: number
  type: TransactionType
  merchantRaw: string
  date: number
  patternId?: number
}

/** An ExtractedTxn joined with its decrypted source SMS, for review screens. */
export interface ReviewTxn extends ExtractedTxn {
  sender: string
  body: string
  /** Best-effort bank display name from the bootstrap extractor. */
  bank?: string
}
