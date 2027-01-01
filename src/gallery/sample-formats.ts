import type { FormatMessage, MessageFormat, MessageFormatDetail } from '@/types/message-format'

/** The formats of 16-Message-formats and 18-Format-derived, for stories and their specs. Made-up messages only. */
export const NOW = new Date(2026, 7, 18, 9, 30)
export const LAST_SCANNED = new Date(2026, 7, 18, 6, 2)

const day = (month: number, date: number) => new Date(2026, month - 1, date, 11, 20)

export const DEBIT: MessageFormat = {
  id: 1,
  status: 'needs-review',
  sender: 'AD-HDFCBK-S',
  template:
    'HDFC Bank: Rs.<AMT> debited from a/c XX4412 on 18-08-26 to <MERCHANT>. Ref 55210934. Not you? Call 18002586161',
  example:
    'HDFC Bank: Rs.480.00 debited from a/c XX4412 on 18-08-26 to BLUE TOKAI. Ref 55210934. Not you? Call 18002586161',
  messages: 84,
  from: day(5, 20),
  to: day(8, 18),
}

export const CARD: MessageFormat = {
  id: 2,
  status: 'approved',
  sender: 'AD-HDFCBK-S',
  template: 'HDFC Bank: Rs <AMT> spent on Card XX8891 at <MERCHANT> on 17-08-26. Avl bal Rs 41,220.10',
  example: 'HDFC Bank: Rs 2,140.00 spent on Card XX8891 at BIGBASKET on 17-08-26. Avl bal Rs 41,220.10',
  messages: 37,
  from: day(5, 22),
  to: day(8, 17),
}

export const CASH: MessageFormat = {
  id: 3,
  status: 'needs-review',
  sender: 'AD-HDFCBK-S',
  template: 'Cash withdrawal of Rs.<AMT> at ATM <MERCHANT> on 11-08-26 from a/c XX4412. Txn 90124411',
  example: 'Cash withdrawal of Rs.5,000.00 at ATM KORAMANGALA 8TH BLK on 11-08-26 from a/c XX4412. Txn 90124411',
  messages: 6,
  from: day(6, 3),
  to: day(8, 11),
}

export const WALLET: MessageFormat = {
  id: 4,
  status: 'needs-review',
  sender: 'VM-PAYTMB-S',
  template: 'Paytm: Rs.<AMT> paid to <MERCHANT> from Paytm Wallet on 18/08/2026. Order ID OD8891244',
  example: 'Paytm: Rs.642.00 paid to Swiggy Instamart from Paytm Wallet on 18/08/2026. Order ID OD8891244',
  messages: 14,
  from: day(6, 2),
  to: day(8, 18),
}

export const TRANSFER: MessageFormat = {
  id: 5,
  status: 'approved',
  sender: 'AX-AXISBK-S',
  template: 'Axis Bank: Rs <AMT> transferred from A/c XX2207 to <MERCHANT> on 05-08-26. Ref no 620917733',
  example: 'Axis Bank: Rs 1,200.00 transferred from A/c XX2207 to RAVI STORES on 05-08-26. Ref no 620917733',
  messages: 11,
  from: day(6, 1),
  to: day(8, 5),
}

export const CREDIT: MessageFormat = {
  id: 6,
  status: 'rejected',
  sender: 'VM-ICICIT-S',
  template: 'ICICI Bank: Acct XX7781 credited with Rs <AMT> on 16-08-26. Info: 8812 Avl Bal Rs 61,400.00',
  example: 'ICICI Bank: Acct XX7781 credited with Rs 9,000.00 on 16-08-26. Info: 8812 Avl Bal Rs 61,400.00',
  messages: 22,
  from: day(5, 19),
  to: day(8, 16),
}

export const BILL: MessageFormat = {
  id: 7,
  status: 'approved',
  sender: 'AX-AIRTEL-S',
  template: 'Airtel: Payment of <AMT> for <MERCHANT> 8041XXXX is done. Ref 77120934',
  example: 'Airtel: Payment of 1,199.00 for BROADBAND 8041XXXX is done. Ref 77120934',
  messages: 1110,
  from: day(8, 1),
  to: day(8, 1),
}

/** In the order of the list. */
export const FORMATS: MessageFormat[] = [DEBIT, WALLET, CASH, BILL, CARD, TRANSFER, CREDIT]

function spend(id: number, amount: number, text: string, merchant: string, date: Date, balance: string): FormatMessage {
  const written = `${String(date.getDate()).padStart(2, '0')}-08-26`
  return {
    id,
    sender: 'AD-HDFCBK-S',
    body: `HDFC Bank: Rs ${text} spent on Card XX8891 at ${merchant} on ${written}. Avl bal Rs ${balance}`,
    date,
    amount,
    merchant,
  }
}

export const DERIVED: MessageFormatDetail = {
  ...CARD,
  name: 'card',
  latest: [
    spend(1, 2140, '2,140.00', 'BIGBASKET', day(8, 17), '41,220.10'),
    spend(2, 1640, '1,640.00', 'NYKAA RETAIL', day(8, 14), '43,360.10'),
    spend(3, 398, '398.00', 'DECATHLON KOR', day(8, 12), '45,000.10'),
  ],
}

const LONG_MERCHANT = 'THE GREAT INDIAN GROCERY AND GENERAL STORES PRIVATE LIMITED KORAMANGALA'

/** A long sender, a merchant and a web address wider than the card, and large counts and amounts. */
export const LONG: MessageFormatDetail = {
  id: 8,
  name: 'long',
  status: 'approved',
  sender: 'VM-THEVERYLONGCOOPERATIVEBANKNAME-S',
  template: `Rs.<AMT> paid to <MERCHANT>. Not you? https://example.com/report/a-payment-you-did-not-make/now`,
  example: `Rs.1,23,45,678.90 paid to ${LONG_MERCHANT}. Not you? https://example.com/report/a-payment-you-did-not-make/now`,
  messages: 128450,
  from: new Date(2025, 11, 30),
  to: day(8, 18),
  latest: [
    {
      id: 1,
      sender: 'VM-THEVERYLONGCOOPERATIVEBANKNAME-S',
      body: `Rs.1,23,45,678.90 paid to ${LONG_MERCHANT}. Not you? https://example.com/report/a-payment-you-did-not-make/now`,
      date: day(8, 18),
      amount: 12345678.9,
      merchant: LONG_MERCHANT,
    },
  ],
}

/** No word of it says its kind, so its title is who sends it: a long name. */
export const NO_KIND: MessageFormatDetail = {
  ...LONG,
  id: 9,
  name: 'no-kind',
  template: 'Rs.<AMT> at <MERCHANT>. Ref 55210934',
  example: 'Rs.480.00 at BLUE TOKAI. Ref 55210934',
  messages: 3,
  latest: [
    {
      id: 1,
      sender: LONG.sender!,
      body: 'Rs.480.00 at BLUE TOKAI. Ref 55210934',
      date: day(8, 18),
      amount: 480,
      merchant: 'BLUE TOKAI',
    },
  ],
}

const debit = (amount: string, merchant: string, written: string, ref: string) =>
  `HDFC Bank: Rs.${amount} debited from a/c XX4412 on ${written} to ${merchant}. Ref ${ref}. Not you? Call 18002586161`

/** A format to tag (17), with the three messages to tag: what the app read is in `amount` and `merchant`. */
export const TO_TAG: MessageFormatDetail = {
  ...DEBIT,
  name: 'debit',
  latest: [
    {
      id: 11,
      sender: 'AD-HDFCBK-S',
      body: debit('480.00', 'BLUE TOKAI', '18-08-26', '55210934'),
      date: new Date(2026, 7, 18, 9, 12),
      amount: 480,
      merchant: 'BLUE TOKAI',
    },
    {
      id: 12,
      sender: 'AD-HDFCBK-S',
      body: debit('1,299.00', 'AMAZON PAY INDIA', '17-08-26', '55210990'),
      date: new Date(2026, 7, 17, 20, 41),
      amount: 1299,
      merchant: 'AMAZON PAY INDIA',
    },
    {
      id: 13,
      sender: 'AD-HDFCBK-S',
      body: debit('75.50', 'CHAAYOS', '16-08-26', '55211002'),
      date: new Date(2026, 7, 16, 16, 5),
      amount: 75.5,
      merchant: 'CHAAYOS',
    },
  ],
}

/** The card spend's new words: its template no longer reads them (#283). */
const newWords = (message: FormatMessage): FormatMessage => ({
  ...message,
  body: message.body.replace('spent on', 'spent today on'),
  amount: undefined,
  merchant: undefined,
})

/** In use, and its three newest messages are in words it can't read (#283). */
export const STOPPED: MessageFormatDetail = {
  ...DERIVED,
  stoppedReading: true,
  example: DERIVED.latest[0].body.replace('spent on', 'spent today on'),
  latest: DERIVED.latest.map(newWords),
}

/** In use because the user added 3 expenses that it had read right, and never taught (#282). */
export const ROSE_APPROVED: MessageFormatDetail = { ...DERIVED, decidedBy: 'rose' }
