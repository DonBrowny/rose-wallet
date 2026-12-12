import { readRowAmount } from './read-row-amount'
import type { StatementTemplate } from './types'

const bankTemplate: StatementTemplate = {
  id: 'bank',
  name: 'Bank',
  bank: 'SAMPLE',
  columns: [
    { role: 'date', header: 'Date', format: 'dd/MM/yy' },
    { role: 'narration', header: 'Narration' },
    { role: 'debit', header: 'Debit' },
    { role: 'credit', header: 'Credit' },
  ],
}

const cardTemplate: StatementTemplate = {
  id: 'card',
  name: 'Card',
  bank: 'SAMPLE',
  columns: [
    { role: 'date', header: 'Date', format: 'dd/MM/yy' },
    { role: 'narration', header: 'Details' },
    { role: 'amount', header: 'Amount', crMarker: 'Cr.' },
  ],
}

describe('readRowAmount', () => {
  const bankIndex = { date: 0, narration: 1, debit: 2, credit: 3 }

  it('reads the debit or the credit column', () => {
    expect(readRowAmount([null, null, '100', null], bankIndex, bankTemplate)).toEqual({ amount: 100, type: 'debit' })
    expect(readRowAmount([null, null, null, '50'], bankIndex, bankTemplate)).toEqual({ amount: 50, type: 'credit' })
  })

  it('prefers the non-zero column when the other holds a zero', () => {
    expect(readRowAmount([null, null, '0.00', '50'], bankIndex, bankTemplate)).toEqual({ amount: 50, type: 'credit' })
    expect(readRowAmount([null, null, '50', 0], bankIndex, bankTemplate)).toEqual({ amount: 50, type: 'debit' })
  })

  it('returns a zero amount typed by the column holding the zero', () => {
    expect(readRowAmount([null, null, '0.00', null], bankIndex, bankTemplate)).toEqual({ amount: 0, type: 'debit' })
    expect(readRowAmount([null, null, null, 0], bankIndex, bankTemplate)).toEqual({ amount: 0, type: 'credit' })
    expect(readRowAmount([null, null, '0.00', '0.00'], bankIndex, bankTemplate)).toEqual({ amount: 0, type: 'debit' })
  })

  it('returns null without an amount and ambiguous with two non-zero amounts', () => {
    expect(readRowAmount([null, null, null, null], bankIndex, bankTemplate)).toBeNull()
    expect(readRowAmount([null, null, '-', ''], bankIndex, bankTemplate)).toBeNull()
    expect(readRowAmount([null, null, '1', '2'], bankIndex, bankTemplate)).toBe('ambiguous')
  })

  it('works with a debit column and no credit column', () => {
    expect(readRowAmount([null, null, '7'], { date: 0, narration: 1, debit: 2 }, bankTemplate)).toEqual({
      amount: 7,
      type: 'debit',
    })
  })

  it('splits a single amount column with the template credit marker', () => {
    const cardIndex = { date: 0, narration: 1, amount: 2 }
    expect(readRowAmount([null, null, '10.00 Cr.'], cardIndex, cardTemplate)).toEqual({ amount: 10, type: 'credit' })
    expect(readRowAmount([null, null, '10.00'], cardIndex, cardTemplate)).toEqual({ amount: 10, type: 'debit' })
  })
})
