import { formatKind } from './format-kind'

describe('formatKind', () => {
  it.each([
    ['Cash withdrawal of Rs.<AMT> at ATM KORAMANGALA from Debit Card XX4412', 'cash'],
    ['HDFC Bank: Rs <AMT> spent on Card XX8891 at <MERCHANT>', 'card'],
    ['Paytm: Rs.<AMT> paid to <MERCHANT> from Paytm Wallet', 'wallet'],
    ['Airtel: Payment of <AMT> received for 8041XXXX', 'bill'],
    ['HDFC Bank: Rs.<AMT> debited from a/c XX4412 to <MERCHANT>', 'sent'],
    ['Acct XX7781 debited for Rs <AMT>; <MERCHANT> credited', 'sent'],
    ['ICICI Bank: Acct XX7781 credited with Rs <AMT>', 'received'],
    ['Something else <AMT>', 'sent'],
  ])('reads %p as %s', (template, kind) => {
    expect(formatKind(template)).toBe(kind)
  })
})
