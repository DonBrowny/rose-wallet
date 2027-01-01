import { saysMoneyCameIn, saysOnlyPayeeGotIt } from './says-money-came-in'

// Made-up messages, in the wording of banks, cards and lenders.
const REF = 'UPI Ref 987654321012'

describe('saysMoneyCameIn', () => {
  it.each([
    `Rs.345.00 credited to your A/c XX4321 on 19-08-26 towards UPI txn paid to DEMO GROCER. ${REF}`,
    `Dear Customer, Rs.345.00 is credited back to A/c XX4321 for UPI txn debited on 18-08-26. ${REF}`,
    'Payment of Rs 100 was credited to your card ending 0000 on 28/MAY/2026.',
    'Rs.2,500.00 credited to your PayZapp Wallet on 08-10-26.',
    `Rs.345.00 transferred to your A/c XX1111 on 18-08-26 from DEMO USER. ${REF}`,
    'Dear customer, Rs.7500 DEMO loan was successfully transferred to your registered bank account ending 0000 - DEMO',
    `Received Rs.345.00 in your A/c XX1111 sent by DEMO USER on 18-08-26. ${REF}`,
    'Rs. 345.00 has been received in your account XX1111 from DEMO USER.',
    'Dear Customer, we have received a payment of INR 15000.00 for credit card ending 0000 on 02-JUL-26. Thank you for using DEMO credit card.',
    'Rs.500 credited to your A/c XX1234 on 01-12-26. Available balance in your overdraft account: Rs 50,000.00 Dr',
    // Sent or paid to the user (#307 review).
    'Sent by AMAZON: refund Rs.345 credited to your A/c XX1111 on 01-01-27.',
    'Rs.345.00 paid to you by AMAZON, credited to your A/c XX1111.',
  ])('is true when money plainly came in: %s', (body) => {
    expect(saysMoneyCameIn(body)).toBe(true)
  })

  it.each([
    // The user's own account was debited in the same message.
    `ICICI Bank Acct XX321 debited for Rs 345.00 on 18-Aug-26; DEMO GROCER credited. ${REF}`,
    `Rs.345.00 debited from A/c XX4321 to A/c XX1111. ${REF}`,
    `Rs.345.00 debited from A/c XX4321 on 18-08-26; amount has been credited. ${REF}`,
    `Rs.345.00 debited from A/c XX4321 and credited to your A/c XX1111. ${REF}`,
    `Your a/c no. XXXXXXXX4321 is debited for Rs.345.00 on 18-08-26 and credited to your A/c XX1111. ${REF}`,
    `Rs.345.00 debited from HDFC Bank XX4321 and credited to your A/c XX1111. ${REF}`,
    'We have debited your DEMO Bank Credit card ending 0000 for Rs 100 and credited to your wallet.',
    // The money went to the user's own deposit from their bank account.
    'Rs. 1,00,000.00 transferred to your PPF/SSY A/c No. XX0000 via HDFC Bank Online Banking.',
    'Rs. 5,000.00 transferred to your RD account XX0000 via Net Banking.',
    // What was credited is not the money.
    'Rs 500 spent on card XX0000 at DEMO STORE. 10 reward points credited to your account.',
    'Rs 500 paid to DEMO STORE. Rs 10 cashback credited to your wallet.',
    // Money left an account or a card, and the message says where it landed (#307 review).
    'Rs.5000 sent via IMPS from a/c XX1234, credited to a/c XX5678 of RAMESH. Ref 1234',
    'Rs.500.00 sent from your HDFC Bank A/c XX1234 via UPI. Credited to RAMESH KUMAR account. Ref 1234',
    'Rs.500 paid via UPI from A/c XX1234 to SWIGGY. Credited to merchant account. Ref 1234',
    'Your account number ending with 1234 has been debited by Rs.500 and credited to RAMESH account.',
    'Rs 10000.00 transferred to your Savings A/c XX5678 from A/c XX1234 on 01-01-27',
    // Cashback, and what may happen.
    'INR 500.00 spent on ICICI Bank Card XX1234 at AMAZON. Cashback of Rs.5 credited to your account',
    'Thank you for using HDFC Bank Card XX1234 for Rs.500.00 at AMAZON on 01-01-27. Refunds, if any, are credited to the card within 7 days.',
    'Thank you for using HDFC Bank Card XX1234 for Rs.500.00 at AMAZON on 01-01-27. Any refund shall be credited to your card.',
    'Rs.500.00 spent at AMAZON. Refunds, if any, are credited to your account within 7 days.',
    'Rs.500.00 spent at AMAZON. As per our refund policy, refunds are credited to your account.',
    'Rs.500 spent at ZOMATO with card XX1234. Refunds are credited to your card in 5-7 working days.',
    'Rs.500 spent at ZOMATO with card XX1234. Refunds get credited to your account in 5-7 days.',
    'Rs.500 spent at ZOMATO. Refunds are credited to your card in 5 to 7 business days.',
    // The user paid, or a balance.
    'Paid Rs.500.00 to PhonePe Wallet on 01-01-27. Rs.500.00 credited to your PhonePe wallet.',
    'Rs.500.00 paid to PhonePe Wallet. Rs.500.00 credited to your PhonePe wallet.',
    'You have sent Rs.500.00. Rs.500.00 credited to your wallet.',
    'Rs.2,000 withdrawn at DEMO ATM on 01-01-27. Avl bal credited to your a/c is Rs.5,000.00',
    // Wordings of #269: "Dr. … and Cr. to", and a debit whose payee "will be credited".
    'Rs.230.00 Dr. from A/C XXXXXX1234 and Cr. to example@okbank. Ref:400000000002. AvlBal:Rs618.85',
    'Your account XXXXXXX0000 debited with Rs. 12345 on 03-05-26 and account XXXXXXX0001/Customer will be credited.',
    // #269's wordings of the user's own debit: "Dr", "used at", "has a debit".
    'Rs.500 Dr. on card 1234 at AMAZON. Rs.5 cashback credited to your account',
    'Card XX1234 used at DEMO MART for Rs.800. Rs.5 credited to your account as cashback',
    'A/c XX1234 has a debit by transfer of Rs.300; credited to your A/c XX9999',
    'Acct XX1234 Dr. INR 500.00 on 01/12/26; credited to your A/c XX9999',
    'Rs.500 paid to YOU AND ME CAFE on 01-01-27. Rs.5 credited to your wallet.',
    // An investment, as a PPF account.
    'Rs 5,000.00 transferred to your Mutual Fund A/c via NACH on 01-01-27.',
    'Rs 5,000.00 transferred to your demat account on 01-01-27.',
    // No "your": it may be anyone's account. Such a message has no money-out word either, so it stays money in.
    `Rs.345.00 credited to HDFC Bank A/c XX4321 on 18-08-26 from VPA demo.user@bank (${REF})`,
    'DEMO STORE refund of Rs 2.00 credited to ICICI Bank Credit Card XX0000 on 06-SEP-26.',
    // The payee's account, or no account at all.
    'INR 1,234.00 credited to beneficiary A/c XX0000 for your NEFT on 25-Nov-26.',
    'Rs. 2,500.00 has been credited to the beneficiary account on 21-08-26.',
    `Rs.345.00 transferred from A/c XX4321 to your A/c XX1111. ${REF}`,
    'INR 5,000 credited for salary of Jul',
    '',
  ])('is false when it is not plain: %s', (body) => {
    expect(saysMoneyCameIn(body)).toBe(false)
  })
})

describe('saysOnlyPayeeGotIt', () => {
  it.each([
    'Confirmation! INR 1,234.00 credited to beneficiary A/c XX0000 for your NEFT on 25-Nov-26. Ref DEMO000000.',
    'DEMO BANK NEFT Transaction with reference number IN0000 for Rs. 2,500.00 has been credited to the beneficiary account on 21-08-26',
    'Your RTGS from DEMO BANK Ac with Ref No DEMO0000 of INR 12,345.00 has been credited to beneficiary Ac XXXX9999 on 21-08-26',
    'Your beneficiary DEMO PAYEE has received Rs. 12,345.00 transferred via NEFT UTR DEMO0000.',
  ])('is true when only the payee got it: %s', (body) => {
    expect(saysOnlyPayeeGotIt(body)).toBe(true)
  })

  it.each([
    'Rs.500 debited from A/c XX1111 and credited to beneficiary A/c XX2222 on 18-08-26.',
    `ICICI Bank Acct XX321 debited for Rs 345.00 on 18-Aug-26; DEMO GROCER credited. ${REF}`,
    'A/c XX1234 Dr with Rs.500; credited to beneficiary A/c XX9999',
    'Rs.500 Dr. from A/C XX1234; credited to beneficiary A/c XX9999',
    'Beneficiary DEMO PAYEE added to your account.',
    `Rs.345.00 credited to your A/c XX4321. ${REF}`,
  ])('is false otherwise: %s', (body) => {
    expect(saysOnlyPayeeGotIt(body)).toBe(false)
  })
})
