import type { NewTransaction, Transaction, TransactionSource } from '@/db/schema'

export interface Expense {
  id: number
  amount: number
  merchantName: string
  categoryName: string
  occurredAt: Date
  source: TransactionSource
  /** The linked SMS, when there is one (decrypted). */
  smsSender?: string
  smsBody?: string
  /** The statement narration, for a row that came from a statement (decrypted). */
  narration?: string
}

export interface ExpenseMonthStats {
  total: number
  count: number
}

export interface InsertTransactionInput
  extends Pick<
    NewTransaction,
    'amount' | 'currency' | 'type' | 'description' | 'source' | 'sourceId' | 'bank' | 'account' | 'refNumber'
  > {
  occurredAt: Date
  smsId?: number | null
  categoryId: number
  merchantId: number
}

export interface UpdateTransactionInput extends Pick<Transaction, 'id' | 'amount'> {
  merchantId: number
  categoryId: number
}
