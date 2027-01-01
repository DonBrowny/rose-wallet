import { isTransactionCandidate } from './is-transaction-candidate'
import { saysMoneyLeft } from './says-money-left'

// Made-up messages, in the wording of banks and wallets.
const REF = 'UPI Ref 987654321012'

it.each([
  `Rs.345.00 debited from a/c **4321 on 18-08-26 to VPA grocer@upi ${REF}. Not you? Call 00000000000`,
  `Sent Rs.345.00\nFrom HDFC Bank A/C *4321\nTo DEMO GROCER\nOn 18/08/26\nRef 987654321012\nNot You?\nCall 00000000000`,
  `Amt Sent Rs.345.00 From HDFC Bank A/C *4321 To DEMO GROCER On 18-08 Ref 987654321012`,
  `Dear UPI user A/C X4321 debited by 345.0 on date 18Aug26 trf to DEMO GROCER Refno 987654321012. If not u? call 0000`,
  `ICICI Bank Acct XX321 debited for Rs 345.00 on 18-Aug-26; DEMO GROCER credited. UPI:987654321012. Call 0000 for dispute.`,
  `ICICI Bank Acct XX321 debited for Rs 345.00 on 18-Aug-26; Demo Grocer and Sons credited.`,
  `UPDATE: INR 345.00 debited from HDFC Bank XX4321 on 18-AUG-26. Info: UPI-DEMO GROCER-987654321012`,
  `Money Transfer:Rs 345.00 from HDFC Bank A/c **4321 on 18-08-26 to demogrocer UPI: 987654321012`,
  `Paid Rs.345.00 to DEMO GROCER with Demo Wallet on 18-08-26. Txn ID 987654321012.`,
  `You have paid Rs.345.00 to DEMO GROCER. ${REF}`,
  `INR 345.00 spent on ICICI Bank Card XX4321 on 18-Aug-26 at DEMO GROCER.`,
  `Rs.345.00 sent from your account to DEMO GROCER. ${REF}`,
])('says that the money left, and is a spend: %s', (body) => {
  expect(saysMoneyLeft(body)).toBe(true)
  expect(isTransactionCandidate(body)).toBe('debit')
})

it.each([
  // It came back.
  `Rs.345.00 credited to your A/c XX4321 on 19-08-26 towards UPI txn paid to DEMO GROCER. ${REF}`,
  `Dear Customer, Rs.345.00 is credited back to A/c XX4321 for UPI txn debited on 18-08-26. ${REF}`,
  `Rs.345.00 debited on 18-08-26 for ${REF} is credited to A/c XX4321.`,
  `Rs.345.00 debited from A/c XX4321 on 18-08-26; amount has been credited. ${REF}`,
  `Rs.345.00 debited from A/c XX4321 on 18-08-26; your account credited. ${REF}`,
  `Rs.345.00 debited from A/c XX4321 on 18-08-26; Rs.345.00 credited. ${REF}`,
  `Rs.345.00 debited from A/c XX4321 on 18-08-26 recredited. ${REF}`,
  `Rs.345.00 debited from A/c XX4321 on 18-08-26; DEMO GROCER credited back. ${REF}`,
  `Rs.345.00 debited from A/c XX4321 on 18-08-26; cashback credited. ${REF}`,
  `Rs.345.00 that was debited on 18-08-26 is back in A/c XX4321. ${REF}`,
  `Rs.345.00 debited on 18-08-26 is now available in your account. ${REF}`,
  `Rs.345.00 debited on 18-08-26 has been restored. ${REF}`,
  `You got Rs.345.00 cashback on Rs.345.00 paid to DEMO GROCER. ${REF}`,
  // It came in.
  `Rs.345.00 transferred to your A/c XX1111 on 18-08-26 from DEMO USER. ${REF}`,
  `Rs.345.00 transferred from A/c XX4321 to your A/c XX1111. ${REF}`,
  `Rs.345.00 transferred from DEMO USER to A/c XX1111. ${REF}`,
  `Received Rs.345.00 in your A/c XX1111 sent by DEMO USER on 18-08-26. ${REF}`,
  `Sent Rs.345.00\nFrom DEMO USER\nTo HDFC Bank A/C *1111\nRef 987654321012`,
  `Sent Rs.345.00 from DEMO USER. ${REF}`,
  `DEMO USER sent you Rs.345.00. ${REF}`,
  `DEMO USER has paid Rs.345.00. ${REF}`,
  `Rs.345.00 paid by DEMO USER. ${REF}`,
  `Payment of Rs.345.00 from DEMO USER. ${REF}`,
  `Rs.345.00 deposited in A/c XX1111, sent from HDFC Bank A/c XX4321. ${REF}`,
  // It does not say.
  `Rs.345.00 debited from A/c XX4321 to A/c XX1111. ${REF}`,
  `Payment of Rs.345.00 at DEMO GROCER was successful. ${REF}`,
  `Rs.345.00 at DEMO GROCER. ${REF}`,
  '',
])('does not plainly say so: %s', (body) => {
  expect(saysMoneyLeft(body)).toBe(false)
})
