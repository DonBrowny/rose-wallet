import { TRANSACTION_TYPE } from '@/db/schema'
import { formatDirection } from './format-direction'

// Synthetic templates only.
describe('formatDirection', () => {
  it.each([
    ['Rs.<AMT> debited from a/c XX4412 on 18-08-26 to <MERCHANT>. Ref 55210934', TRANSACTION_TYPE.Debit],
    ['INR <AMT> spent on Card XX8891 at <MERCHANT>', TRANSACTION_TYPE.Debit],
    ['Dear UPI user A/C X0000 debited by <AMT> on date 01Dec26 trf to <MERCHANT>', TRANSACTION_TYPE.Debit],
    ['Acct XX7781 credited with Rs <AMT> on 16-08-26. Avl Bal Rs 61,400.00', TRANSACTION_TYPE.Credit],
    ['Your A/c X0000-credited by Rs.<AMT> on 01Dec26 transfer from <MERCHANT>', TRANSACTION_TYPE.Credit],
  ])('reads %s as its messages read', (template, direction) => {
    expect(formatDirection(template)).toBe(direction)
  })

  it('says nothing of a template that says nothing', () => {
    expect(formatDirection('Rs.<AMT> at <MERCHANT> on 12-08-26')).toBeNull()
  })
})
