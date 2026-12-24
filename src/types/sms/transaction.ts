import type { PatternStatus, TransactionType } from '@/db/schema'
import type { ReviewTxn } from '@/types/sms-parsing'

export type { SMSMessage } from 'rose-sms-reader'

/** @deprecated only sms-data-extractor still speaks this — use TransactionType from '@/db/schema' */
export type Intent = 'not_txn' | 'expense' | 'income'

/** A message format found in the messages, with a few of them, before it is stored in `patterns`. */
export interface DistinctPattern {
  id: string
  template: string
  groupingTemplate: string
  occurrences: number
  transactions: ReviewTxn[]
  patternType: TransactionType
  status: PatternStatus
}
