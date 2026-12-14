import { suggestColumnRoles } from './suggest-column-roles'

describe('suggestColumnRoles', () => {
  it('reads a savings account header with debit and credit columns', () => {
    expect(
      suggestColumnRoles([
        'Date',
        'Narration',
        'Chq./Ref.No.',
        'Value Dt',
        'Withdrawal Amt.',
        'Deposit Amt.',
        'Closing Balance',
      ])
    ).toEqual({ date: 0, narration: 1, ref: 2, debit: 4, credit: 5 })
  })

  it('reads a card header with one amount column', () => {
    expect(suggestColumnRoles(['Sr.No.', 'Transaction Date', 'Details', 'Amount (INR)', 'Reward Points'])).toEqual({
      date: 1,
      narration: 2,
      amount: 3,
    })
  })

  it('gives a role to the first column that names it', () => {
    expect(suggestColumnRoles(['Txn Date', 'Value Date', 'Description', 'Debit', 'Credit'])).toEqual({
      date: 0,
      narration: 2,
      debit: 3,
      credit: 4,
    })
  })

  it('prefers debit and credit columns over an amount column', () => {
    expect(suggestColumnRoles(['Date', 'Particulars', 'Amount', 'Debit', 'Credit'])).toEqual({
      date: 0,
      narration: 1,
      debit: 3,
      credit: 4,
    })
  })

  it('leaves a direction column and blank or unknown cells alone', () => {
    expect(suggestColumnRoles(['Date', null, 'Remarks', 'Transaction Amount', 'Dr/Cr', 'Balance'])).toEqual({
      date: 0,
      narration: 2,
      amount: 3,
    })
  })
})
