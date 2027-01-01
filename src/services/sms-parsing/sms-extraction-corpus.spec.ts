import { TRANSACTION_TYPE, type TransactionType } from '@/db/schema'
import { isCompletedSpend, isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { extractAccountHint } from '@/utils/transaction-identity/extract-account-hint'
import { extractReferenceNumber } from '@/utils/transaction-identity/extract-reference-number'
import { SMSDataExtractor } from './sms-data-extractor-service'

/**
 * Real-world corpus: one entry per SMS format family observed in an actual inbox
 * export (ICICIT / HDFCBK / SBIUPI senders). Bodies are verbatim except that
 * account tails, reference numbers, phone numbers, person names, employers and
 * localities are cooked-up. Amount/merchant expectations describe the bootstrap
 * extractor's contract for the pattern-review pre-fill.
 */

interface TxnEntry {
  label: string
  body: string
  type: TransactionType
  amount: number
  merchant: string | undefined
  /** Bank reference (UPI / IMPS) the message carries, or undefined. */
  reference: string | undefined
  /** Last digits of the user's account or card, or undefined. */
  account: string | undefined
}

interface NonTxnEntry {
  label: string
  body: string
  reference: string | undefined
  account: string | undefined
}

const TRANSACTIONS: TxnEntry[] = [
  {
    label: 'hdfc upi sent to person',
    body: 'Amt Sent Rs.1065.00 From HDFC Bank A/C *5432 To SENTHIL K On 14-02 Ref 543210987654 Not You? Call 54321098765/SMS BLOCK UPI to 5432109876',
    type: TRANSACTION_TYPE.Debit,
    amount: 1065,
    merchant: 'SENTHIL K',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'sbi upi transfer, amount without currency marker',
    body: 'Dear UPI user A/C X5432 debited by 50.0 on date 05May24 trf to Mr Arun Prakash Refno 543210987654. If not u? call 5432109876. -SBI',
    type: TRANSACTION_TYPE.Debit,
    amount: 50,
    merchant: 'Mr Arun Prakash',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'icici credit card spend with Avl Lmt tail',
    body: 'INR 920.00 spent on ICICI Bank Card XX5432 on 13-Oct-23 at IND*Amazon.in -. Avl Lmt: INR 2,63,617.00. To dispute,call 18002662/SMS BLOCK 4321 to 5432109876',
    type: TRANSACTION_TYPE.Debit,
    amount: 920,
    merchant: 'IND*Amazon.in',
    reference: undefined,
    account: '5432',
  },
  {
    label: 'hdfc atm withdrawal with comma-fused location',
    body: "ALERT:You've withdrawn Rs.10000.00 via Debit Card xx5432 at ANNA NGR,PORUR on 2018-11-26:08:57:30.Avl Bal Rs.38984.96.Not you?Call 54321098765.",
    type: TRANSACTION_TYPE.Debit,
    amount: 10000,
    merchant: 'ANNA NGR,PORUR',
    reference: undefined,
    account: '5432',
  },
  {
    label: 'hdfc money transfer to lowercase upi handle',
    body: 'Money Transfer:Rs 500.00 from HDFC Bank A/c **5432 on 03-09-23 to kmstores UPI: 543210987654 Not you? Call 54321098765',
    type: TRANSACTION_TYPE.Debit,
    amount: 500,
    merchant: 'kmstores',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'hdfc upi debit to biller vpa, cta tail "to report"',
    body: 'Rs 589.00 debited from a/c **5432 on 29-05-19 to VPA billdesk.airtel-postpaid@icici(UPI Ref No 543210987654). Not you? Call on 54321098765 to report',
    type: TRANSACTION_TYPE.Debit,
    amount: 589,
    merchant: 'billdesk.airtel-postpaid@icici',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'hdfc card spend with five-word merchant',
    body: 'Rs.500 spent on HDFC Bank Card x5432 at BPCL ASM FUEL POINT A on 2024-01-31:17:24:52 Avl bal: 1269999.05.Not You? Call 54321098765 / SMS BLOCK DC 4321 to 5432109876',
    type: TRANSACTION_TYPE.Debit,
    amount: 500,
    merchant: 'BPCL ASM FUEL POINT A',
    reference: undefined,
    account: '5432',
  },
  {
    label: 'hdfc netbanking payment ("Thanks for paying")',
    body: 'Thanks for paying Rs.949.76 from A/c XXXX5432 to CCAGodaddyIndiaDomai via NetBanking. Call 54321098765 if txn not done by you',
    type: TRANSACTION_TYPE.Debit,
    amount: 949.76,
    merchant: 'CCAGodaddyIndiaDomai',
    reference: undefined,
    account: '5432',
  },
  {
    label: 'hdfc debit card store spend ("Thank you for using")',
    body: 'Thank you for using Debit Card ending 4321 for Rs.141.00 in CHENNAI at SARAVANA STORES TEX on 2018-06-02:14:32:56 Avl bal: Rs.134284.11',
    type: TRANSACTION_TYPE.Debit,
    amount: 141,
    merchant: 'SARAVANA STORES TEX',
    reference: undefined,
    account: '4321',
  },
  {
    label: 'hdfc emi debit with Info blob, no merchant',
    body: 'UPDATE: INR 6,627.00 debited from A/c XX5432 on 05-NOV-18. Info: EMI 30754321 Chq S54321098765 543210987654. Avl bal:INR 7,072.46',
    type: TRANSACTION_TYPE.Debit,
    amount: 6627,
    merchant: undefined,
    reference: undefined,
    account: '5432',
  },
  {
    label: 'hdfc upi debit with vpa inside Info blob',
    body: 'UPDATE: INR 10,000.00 debited from HDFC Bank XX5432 on 03-FEB-23. Info: UPI-ICCL ZERODHA COIN-zerodhamf@hdfcbank-HDFC0000060-543210987654-oRUjhAaDEfuHdyvAHO. Avl bal:INR 9,87,950.72',
    type: TRANSACTION_TYPE.Debit,
    amount: 10000,
    merchant: 'zerodhamf@hdfcbank',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'hdfc netbanking payment successful',
    body: 'Payment Successful! Rs. 50000.00 from A/c **********5432 to RAZPBSEINDIACOM via HDFC Bank NetBanking. Not you?Call 54321098765',
    type: TRANSACTION_TYPE.Debit,
    amount: 50000,
    merchant: 'RAZPBSEINDIACOM',
    reference: undefined,
    account: '5432',
  },
  {
    label: 'hdfc account-to-account transfer, no merchant',
    body: 'Rs. 49345.00 debited from a/c **5432 on 18-05-19 to a/c **5432 (UPI Ref No. 543210987654). Not you? Call on 54321098765 to report',
    type: TRANSACTION_TYPE.Debit,
    amount: 49345,
    merchant: undefined,
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'hdfc upi credit from vpa',
    body: 'Rs. 200.00 credited to a/c XXXXXX5432 on 12-06-19 by a/c linked to VPA arunstores@okhdfcbank (UPI Ref No 543210987654).',
    type: TRANSACTION_TYPE.Credit,
    amount: 200,
    merchant: 'arunstores@okhdfcbank',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'sbi upi credit from person',
    body: 'Dear SBI User, your A/c X5432-credited by Rs.99 on 14Aug24 transfer from PRAVEEN R Ref No 543210987654 -SBI',
    type: TRANSACTION_TYPE.Credit,
    amount: 99,
    merchant: 'PRAVEEN R',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'hdfc salary deposit with NEFT blob',
    body: 'Update! INR 1,72,393.00 deposited in HDFC Bank A/c XX5432 on 29-SEP-23 for NEFT Cr-SCBL0036001-ACME ANALYTICS PRIVATE LIMITED-Ramesh Kumar-IN1ON2309290B8F6.Avl bal INR 11,41,678.60. Cheque deposits in A/C are subject to clearing',
    type: TRANSACTION_TYPE.Credit,
    amount: 172393,
    merchant: undefined,
    reference: undefined,
    account: '5432',
  },
  {
    label: 'hdfc imps credit from mobile-linked account',
    body: 'UPDATE: Your A/c XX5432 credited with INR 25,300.00 on 14-11-18 by A/c linked to mobile no XX5432 (IMPS Ref No. 543210987654) Available bal: INR 31,757.46',
    type: TRANSACTION_TYPE.Credit,
    amount: 25300,
    merchant: undefined,
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'hdfc credit alert from phone-number vpa',
    body: 'Credit Alert! Rs.250.00 credited to HDFC Bank A/c xx5432 on 13-02-25 from VPA 5432109876@axl (UPI 543210987654)',
    type: TRANSACTION_TYPE.Credit,
    amount: 250,
    merchant: '5432109876@axl',
    reference: '543210987654',
    account: '5432',
  },
  {
    label: 'hdfc rtgs deposit, tilde-delimited fields',
    body: 'RTGS Money Deposited~INR 4,12,000.00~To Ravi~Txn No: HDFCR54321098765432109~On 01-09-2025 at 21:56:01~-HDFC Bank',
    type: TRANSACTION_TYPE.Credit,
    amount: 412000,
    merchant: 'Ravi',
    reference: undefined,
    account: undefined,
  },
  {
    label: 'icici credit card payment received',
    body: 'Payment of Rs 32,948.16 has been received on your ICICI Bank Credit Card XX5432 through Bharat Bill Payment System on 13-MAR-25.',
    type: TRANSACTION_TYPE.Credit,
    amount: 32948.16,
    merchant: undefined,
    reference: undefined,
    account: '5432',
  },
]

const NON_TRANSACTIONS: NonTxnEntry[] = [
  {
    label: 'upi collect request',
    body: 'Indiaideas has requested Rs. 399.00 from you through UPI. To authorize debit from your account please login to your UPI App. To pay instantly click here http://bit.ly/2Qh8kh4',
    reference: undefined,
    account: undefined,
  },
  {
    label: 'google pay collect request',
    body: 'Amazon India has requested Rs548.27 frm u on Google Pay app. Once approved, money will be debited frm ur a/c -SBI',
    reference: undefined,
    account: undefined,
  },
  {
    label: 'credit card due reminder',
    body: 'Pay Total Amount Due of Rs 27,491.45 or Minimum Amount Due of Rs 1,380.00 by 30-May-26 towards ICICI Bank Credit Card XX5432. Delay/Non-payment is reported to Credit Bureaus. Ignore if paid.',
    reference: undefined,
    account: '5432',
  },
  {
    label: 'emi due reminder',
    body: 'Alert: EMI of Rs. 44835 is due on 07-Apr-2026, for HDFC Bank Loan A/c 543210987. Please ensure sufficient balance to avoid bounce and delayed interest charges.',
    reference: undefined,
    account: '0987',
  },
  {
    label: 'reversal of unsuccessful atm withdrawal',
    body: 'Your unsuccessful ATM WDL txn on HDFC Bank DEBIT/ATM Card ending 4321 of Rs. 50000.00 at location +MADIPAKKAM OATM on 2019-05-18:13:45:20 is reversed to A/c. Regret inconvenience.',
    reference: undefined,
    account: '4321',
  },
  {
    label: 'otp with amount in body',
    body: '892 is your OTP to increase HDFC Bank Fund Transfer Limit to Rs.4,000,000.00 Ref No.XXXX5432 NEVER share OTP',
    reference: undefined,
    account: undefined,
  },
  {
    label: 'declined card transaction',
    body: 'TXN DECLINED: Rs.150.00 on 23-06-26 at 22:57 on HDFC Bank Debit Card xx5432. Reason: Online Usage disabled. Enable it:https://1.hdfc.bank.in/HDFCBK/a/14AjOHa',
    reference: undefined,
    account: '5432',
  },
]

describe('SMS extraction corpus (anonymized real formats)', () => {
  it.each(TRANSACTIONS)('$label', (entry) => {
    expect(isTransactionCandidate(entry.body)).toBe(entry.type)
    expect(isCompletedSpend(entry.body)).toBe(entry.type === TRANSACTION_TYPE.Debit)

    const intent = entry.type === TRANSACTION_TYPE.Credit ? 'income' : 'expense'
    const fields = SMSDataExtractor.extract(entry.body, intent)
    expect(fields.amount?.value).toBe(entry.amount)
    expect(fields.merchant).toBe(entry.merchant)
  })

  it.each(NON_TRANSACTIONS)('$label is not a transaction candidate', (entry) => {
    expect(isTransactionCandidate(entry.body)).toBeNull()
  })

  // A name from a place of #272 fills a silence: it changes neither whether a message is a finished spend nor anything
  // else that reads the message with its merchant taken out.
  it.each([...TRANSACTIONS, ...NON_TRANSACTIONS])(
    '$label: isCompletedSpend() answers as without a name',
    ({ body }) => {
      for (const intent of ['expense', 'income'] as const) {
        const { merchant } = SMSDataExtractor.extract(body, intent)
        expect(isCompletedSpend(body, merchant ?? '')).toBe(isCompletedSpend(body))
      }
    }
  )

  it.each([...TRANSACTIONS, ...NON_TRANSACTIONS])('$label: reference and account hint', (entry) => {
    expect(extractReferenceNumber(entry.body)).toBe(entry.reference)
    expect(extractAccountHint(entry.body)).toBe(entry.account)
  })
})

/** The same message at another time: every number in it is another one, the month too. */
function later(body: string): string {
  return body
    .replace(/[1-9]/g, (digit) => String((Number(digit) % 9) + 1))
    .replace(/(\d[ -]?)(jan|feb|mar|may|aug|sep|oct|nov)(?=[ -]?\d)/gi, '$1Jun')
}

describe('a message format made from each of them', () => {
  const formats = TRANSACTIONS.map(({ label, body, amount, merchant }) => ({
    label,
    body,
    merchant,
    later: later(body),
    laterAmount: Number(later(String(amount))),
    template: buildTemplateFromLabels([{ body, amount, merchant }])?.template ?? '',
  }))

  // In these two the merchant is part of a longer word, whose other parts change too.
  const GLUED = ['hdfc upi debit with vpa inside Info blob', 'hdfc rtgs deposit, tilde-delimited fields']

  it.each(formats.filter(({ label }) => !GLUED.includes(label)))(
    '$label: reads a later message',
    ({ template, later: body, laterAmount, merchant }) => {
      expect(extractWithTemplate(template, body)).toEqual({
        amount: laterAmount,
        ...(merchant && { merchantRaw: later(merchant) }),
      })
    }
  )

  // Next to a date or a number that changed, as well as between words.
  it.each(formats)('$label: does not read one that says more', ({ template, later: body, merchant }) => {
    const words = body.split(' ')
    for (let at = 1; at <= words.length; at += 1) {
      const more = [...words.slice(0, at), 'has been reversed', ...words.slice(at)].join(' ')
      const read = extractWithTemplate(template, more)
      // Beside the merchant, new words are taken for a part of its name: then it is no merchant Rose knows.
      if (read) expect([merchant && read.merchantRaw]).not.toEqual([merchant && later(merchant)])
    }
  })
})
