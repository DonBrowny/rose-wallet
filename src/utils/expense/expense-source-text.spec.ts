import type { Expense } from '@/types/expense'
import { expenseSourceText } from './expense-source-text'

const base: Expense = {
  id: 1,
  amount: 560,
  merchantName: 'SUNRISE DAIRY',
  categoryName: 'Other',
  categoryIcon: null,
  categoryColorSlot: null,
  occurredAt: new Date(2026, 11, 14),
  source: 'sms',
}

describe('expenseSourceText', () => {
  it('gives the SMS and its sender for an SMS expense', () => {
    expect(expenseSourceText({ ...base, smsSender: 'AD-ICICIT-S', smsBody: 'Rs.560.00 spent' })).toEqual({
      kind: 'sms',
      text: 'Rs.560.00 spent',
      from: 'AD-ICICIT-S',
    })
  })

  it('gives the statement line for a statement row, even when an SMS is linked', () => {
    const expense: Expense = { ...base, source: 'statement', narration: 'UPI/DR/418211', smsBody: 'Rs.560.00 spent' }

    expect(expenseSourceText(expense)).toEqual({ kind: 'statement', text: 'UPI/DR/418211' })
  })

  it('names a statement line by its template', () => {
    const expense: Expense = { ...base, source: 'statement', narration: 'UPI/DR/418211', statementName: 'HDFC savings' }

    expect(expenseSourceText(expense)?.from).toBe('HDFC savings')
  })

  it('falls back to the linked SMS for a statement row without its line', () => {
    expect(expenseSourceText({ ...base, source: 'statement', smsBody: 'Rs.560.00 spent' })?.kind).toBe('sms')
  })

  it('has nothing for a typed expense, or text that could not be read', () => {
    expect(expenseSourceText({ ...base, source: 'manual' })).toBeUndefined()
    expect(expenseSourceText(base)).toBeUndefined()
  })
})
