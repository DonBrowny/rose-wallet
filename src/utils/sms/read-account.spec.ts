import { readAccount } from './read-account'

// Synthetic messages only.
describe('readAccount', () => {
  it.each([
    ['Rs.642.00 debited from a/c XX4412 on 18-08-26', 'XX4412'],
    ['Rs.250 debited from A/c **1234 to VPA shop@upi', 'XX1234'],
    ['INR 99 spent on Card XX8891 at BIGBASKET', 'XX8891'],
    ['Spent on card ending with 8891 at SHOP', 'XX8891'],
    ['Your account no. 50100012344321 is debited', 'XX4321'],
    ['Acct X901 debited for Rs 500', 'XX901'],
    ['Rs.99.50 paid from your wallet. Ref 55210934', undefined],
    ['Card used at SHOP for Rs 1200', undefined],
  ])('reads the account of %j', (message, account) => {
    expect(readAccount(message)).toBe(account)
  })
})
