import type { TransactionSource } from '@/db/schema'

const LABELS: Record<TransactionSource, string> = {
  sms: 'SMS',
  statement: 'Bank statement',
  email: 'Email',
  manual: 'Added by you',
}

/** Where a transaction came from, in words. */
export function transactionSourceLabel(source: TransactionSource): string {
  return LABELS[source]
}
