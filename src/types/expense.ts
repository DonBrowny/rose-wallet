import type { NewTransaction, Transaction, TransactionSource } from '@/db/schema'

export interface Expense {
  id: number
  amount: number
  merchantName: string
  /** 'Uncategorized' when the expense has no category. */
  categoryName: string
  /** The category's icon key (categories.icon); null for its letter, or when there is no category. */
  categoryIcon: string | null
  /** The category's colour slot (categories.color_slot); null when the expense has no category. */
  categoryColorSlot: number | null
  occurredAt: Date
  source: TransactionSource
  /** The linked SMS, when there is one (decrypted). */
  smsSender?: string
  smsBody?: string
  /** The statement narration, for a row that came from a statement (decrypted). */
  narration?: string
  /** The name of the statement template the row was imported with ("HDFC savings"). Filled by fetchExpenseById only. */
  statementName?: string
  /** The bank and the account's last digits, when known. Filled by fetchExpenseById only. */
  bank?: string | null
  account?: string | null
  /** The merchant's and the category's ids; null when the expense has none. Filled by fetchExpenseById only. */
  merchantId?: number | null
  categoryId?: number | null
}

/** An expense for its detail screen: with the total of its month, for its share. */
export interface ExpenseDetail extends Expense {
  monthTotal: number
}

export interface ExpenseMonthStats {
  total: number
  count: number
}

/** What the expenses of one calendar month add up to. `month` is 0-11. */
export interface MonthTotal extends ExpenseMonthStats {
  year: number
  month: number
}

/** What a month's expenses in one category add up to. */
export interface CategoryTotal extends ExpenseMonthStats {
  /** Null for the expenses with no category. */
  categoryId: number | null
  /** 'Uncategorized' when there is no category. */
  categoryName: string
  categoryIcon: string | null
  categoryColorSlot: number | null
}

export interface InsertTransactionInput extends Pick<
  NewTransaction,
  'amount' | 'currency' | 'type' | 'description' | 'source' | 'sourceId' | 'bank' | 'account' | 'refNumber'
> {
  occurredAt: Date
  smsId?: number | null
  /** Null for an expense typed in without one. */
  categoryId: number | null
  merchantId: number | null
  /** The scan that adds it without asking. */
  addedByScanAt?: Date
}

/** What the last scan that added spends by itself added, and is still there. */
export interface ScanAdditions {
  /** When that scan started. */
  scanAt: Date
  /** The newest first. */
  expenses: Expense[]
}

export interface UpdateTransactionInput extends Pick<Transaction, 'id' | 'amount'> {
  /** Null for a typed expense with no name. */
  merchantId: number | null
  /** Null keeps the expense uncategorized. */
  categoryId: number | null
}
