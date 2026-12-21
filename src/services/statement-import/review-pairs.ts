import type { TransactionSource, TransactionType } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { fetchTransactionSummaries } from '@/services/database/transactions-repository'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { localDateFromCalendarDate } from '@/utils/date/local-date-from-calendar-date'
import { merchantKeyFromNarration } from '@/utils/merchant/merchant-key-from-narration'
import { merchantNameFromKey } from '@/utils/merchant/merchant-name-from-key'
import type { StatementImportPlan } from './import-statement'

export interface ReviewSide {
  occurredAt: Date | null
  amount: number
  type: TransactionType
  /** The merchant's name (a typed expense with none: its category); for the statement row, read from its narration. */
  merchant: string | null
  source: TransactionSource
}

/** A statement row and the transaction already in Rose it probably is. */
export interface ReviewPair {
  /** The statement row's position in `plan.rows`: what an answer refers to. */
  position: number
  existingId: number
  statement: ReviewSide & { narration: string }
  existing: ReviewSide
}

/** The plan's matches the user is asked about, with both sides to show. */
export async function getReviewPairs(db: AppDb, plan: StatementImportPlan): Promise<ReviewPair[]> {
  const toReview = plan.rows.flatMap((row, position) =>
    row.kind === 'duplicate' && row.needsReview ? [{ position, existingId: row.existingId }] : []
  )
  const existing = await fetchTransactionSummaries(
    db,
    toReview.map((pair) => pair.existingId)
  )

  return toReview.flatMap(({ position, existingId }) => {
    const match = existing.get(existingId)
    if (!match) return []

    const row = plan.input.rows[position]
    const key = merchantKeyFromNarration(row.narration)
    return [
      {
        position,
        existingId,
        statement: {
          occurredAt: localDateFromCalendarDate(row.date),
          amount: row.amount,
          type: row.type,
          merchant: key ? merchantNameFromKey(key) : null,
          source: 'statement',
          narration: row.narration,
        },
        existing: {
          occurredAt: match.occurredAt,
          amount: match.amount,
          type: match.type,
          // An expense typed in without a name goes by its category, as in the lists.
          merchant: match.merchantName ?? (match.source === 'manual' ? (match.categoryName ?? UNKNOWN_MERCHANT) : null),
          source: match.source,
        },
      },
    ]
  })
}

/**
 * The "different transaction" answers that still hold after planning the same statement
 * again: those whose row is still asked about, against the same existing transaction.
 * Pairs that changed start again from the default, "same transaction".
 */
export function carryReviewAnswers(
  previous: StatementImportPlan,
  separate: readonly number[],
  next: StatementImportPlan
): number[] {
  return separate.filter((position) => {
    const before = previous.rows[position]
    const after = next.rows[position]
    return (
      before?.kind === 'duplicate' &&
      after?.kind === 'duplicate' &&
      after.needsReview &&
      after.existingId === before.existingId
    )
  })
}
