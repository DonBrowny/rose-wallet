import type { Expense } from '@/types/expense'

export interface ExpenseSourceText {
  kind: 'sms' | 'statement'
  /** The message or the statement line, as it arrived. */
  text: string
  /** Who sent the SMS; undefined for a statement line. */
  sender?: string
}

/**
 * The text an expense was read from: the statement line for a statement row, else its SMS (a statement
 * row can also be linked to an SMS saved later). Undefined for a typed expense, or text that is gone.
 */
export function expenseSourceText(expense: Expense): ExpenseSourceText | undefined {
  if (expense.source === 'statement' && expense.narration) return { kind: 'statement', text: expense.narration }
  if (expense.smsBody) return { kind: 'sms', text: expense.smsBody, sender: expense.smsSender }
  return undefined
}
