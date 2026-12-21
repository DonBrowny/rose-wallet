import { ArrowDownLeft, Banknote, CreditCard, Forward, Landmark, ReceiptText, Wallet } from 'lucide-react-native'
import { formatHeading } from './format-kind'

const sender = 'AD-HDFCBK-S'

describe('formatHeading', () => {
  it.each([
    ['ICICI Bank: Acct XX7781 credited with Rs <AMT>', 'Money received', ArrowDownLeft],
    ['Cash withdrawal of Rs.<AMT> at ATM KORAMANGALA from Debit Card XX4412', 'Cash withdrawal', Banknote],
    ['Rs <AMT> withdrawn from A/c XX4412', 'Cash withdrawal', Banknote],
    ['HDFC Bank: Rs <AMT> spent on Card XX8891 at <MERCHANT>', 'Card spend', CreditCard],
    ['Paytm: Rs.<AMT> paid to <MERCHANT> from Paytm Wallet', 'Wallet payment', Wallet],
    ['Airtel: Payment of <AMT> for 8041XXXX is done', 'Bill payment', ReceiptText],
    ['HDFC Bank: Rs.<AMT> debited from a/c XX4412 to <MERCHANT>', 'Money sent', Forward],
    ['Rs <AMT> charged to A/c XX4412', 'Money sent', Forward],
    ['Rs <AMT> deducted from A/c XX4412', 'Money sent', Forward],
  ])('reads %p as %s', (template, title, icon) => {
    expect(formatHeading({ template, sender })).toEqual({ title, icon, sender: 'HDFC Bank' })
  })

  it.each([
    'Refund of Rs <AMT> to your Card XX8891',
    'Rs <AMT> refunded to your Card XX8891',
    'Rs <AMT> reversed to your Card XX8891',
    'Cash deposited: Rs <AMT> in A/c XX4412',
    'Rs <AMT> received in your Paytm Wallet',
    'Airtel: Payment of <AMT> received for 8041XXXX',
    'Cash deposit: Rs <AMT> credited to a/c XX4412',
    'Acct XX7781 debited for Rs <AMT>; <MERCHANT> credited',
  ])('lets a credit word win over the others: %p', (template) => {
    expect(formatHeading({ template, sender }).title).toBe('Money received')
  })

  it('takes the name of the sender when nothing matches, and does not say it twice', () => {
    const heading = formatHeading({ template: 'Rs <AMT> at <MERCHANT>', sender })

    expect(heading).toEqual({ title: 'HDFC Bank', icon: Landmark })
  })
})
