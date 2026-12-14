import type { TransactionSource } from '@/db/schema'
import { formatCurrency } from '@/utils/formatter/format-currency'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

const FROM_SOURCE: Record<TransactionSource, string> = {
  statement: 'from your statement',
  sms: 'from another SMS',
  email: 'from an email',
  manual: 'you added',
}

export interface SameTransactionCandidate {
  amount: number
  occurredAt: Date
  source: TransactionSource
  merchantName: string | null
}

/**
 * The question asked when an SMS being saved may be a transaction already in the ledger:
 * "This looks like the ₹200 at Sunrise Dairy on 3 Mar from your statement. Same transaction?"
 */
export function sameTransactionQuestion(candidate: SameTransactionCandidate): string {
  const amount = formatCurrency(candidate.amount, !Number.isInteger(candidate.amount))
  const merchant = candidate.merchantName?.trim() ? ` at ${candidate.merchantName.trim()}` : ''
  const date = `${candidate.occurredAt.getDate()} ${MONTHS[candidate.occurredAt.getMonth()]}`
  return `This looks like the ${amount}${merchant} on ${date} ${FROM_SOURCE[candidate.source]}. Same transaction?`
}
