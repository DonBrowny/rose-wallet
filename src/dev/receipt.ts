// Dev only: a made-up payment receipt for the device tests of a shared screenshot (`# share:` in tools/maestro), from
// the link rosewallet://dev/receipt?app=gpay&to=Happy%20Tails&amount=480&daysAgo=0. The runner takes a picture of it, so
// it can have today's date, which a committed image cannot. The labels are the payment apps' own words, and every value
// is invented. No logos. Metro hides src/dev and src/app/dev from a release build. Never import it from app code.

const APPS = ['gpay', 'bhim'] as const
export type ReceiptApp = (typeof APPS)[number]

/** The link's parameters, as expo-router gives them. One left out has a made-up value. */
export interface ReceiptParams {
  app?: string
  to?: string
  /** Rupees: 480 or 480.50. `smudged` draws a grey bar in its place. */
  amount?: string
  /** 0 is today. `smudged` leaves the date out. */
  daysAgo?: string
  /** 24-hour clock: 09:12. */
  time?: string
  /** 12 digits. */
  ref?: string
  upi?: string
  bank?: string
  /** The last four digits of the account. */
  account?: string
  from?: string
  /** What the app says of the payment: Completed, Paid, Pending, Failed. */
  status?: string
  remarks?: string
}

export interface ReceiptLine {
  label?: string
  /** Under the label, each on its own line. */
  values: string[]
}

export interface Receipt {
  app: ReceiptApp
  /** Over the amount: "To Happy Tails" in Google Pay, the app's name in BHIM. */
  heading: string[]
  /** Null for one that nobody can read. */
  amount: string | null
  /** Under the amount: the button, the status, the date. */
  summary: string[]
  lines: ReceiptLine[]
  foot: string[]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function ordinal(day: number): string {
  if (day > 10 && day < 20) return `${day}th`
  return `${day}${['th', 'st', 'nd', 'rd'][day % 10] ?? 'th'}`
}

function paidAt(now: Date, daysAgo: string, time: string): Date {
  const days = Number(daysAgo)
  const clock = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  if (!Number.isInteger(days) || days < 0) throw new Error(`daysAgo must be 0 or more days, not "${daysAgo}".`)
  if (!clock) throw new Error(`time must be like 09:12, not "${time}".`)
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, Number(clock[1]), Number(clock[2]))
}

function clockOf(date: Date, pad: boolean): string {
  const hour = String(date.getHours() % 12 || 12)
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${pad ? hour.padStart(2, '0') : hour}:${minute} ${date.getHours() < 12 ? 'am' : 'pm'}`
}

function rupees(amount: string, decimals: number): string | null {
  if (amount === 'smudged') return null
  const value = Number(amount)
  if (!Number.isFinite(value) || value <= 0) throw new Error(`amount must be a number above 0, not "${amount}".`)
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: 2 })}`
}

/** What the receipt says. Throws on a value it cannot draw. */
export function receiptOf(params: ReceiptParams, now: Date): Receipt {
  const app = APPS.find((name) => name === params.app)
  if (!app) throw new Error(`app must be one of ${APPS.join(', ')}, not "${params.app}".`)
  const {
    to = 'Happy Tails',
    amount = '480',
    daysAgo = '0',
    time = '09:12',
    ref = '612345678901',
    upi = 'happytails@upi',
    bank = 'Demo Bank',
    account = '0000',
    from = 'Asha Demo',
    status = app === 'gpay' ? 'Completed' : 'Paid',
    remarks = 'Dog food',
  } = params
  const isDateRead = daysAgo !== 'smudged'
  const date = paidAt(now, isDateRead ? daysAgo : '0', time)
  const month = MONTHS[date.getMonth()]

  if (app === 'gpay') {
    return {
      app,
      heading: [`To ${to}`],
      amount: rupees(amount, Number.isInteger(Number(amount)) ? 0 : 2),
      summary: [
        'Pay again',
        status,
        ...(isDateRead ? [`${date.getDate()} ${month} ${date.getFullYear()}, ${clockOf(date, false)}`] : []),
      ],
      lines: [
        { values: [`${bank} ${account}`] },
        { label: 'UPI reference number', values: [ref] },
        { label: `To: ${to.toUpperCase()}`, values: [`on Google Pay`, upi] },
        { label: `From: ${from.toUpperCase()} (${bank})`, values: ['demo••••@upi'] },
        { label: 'Google transaction ID', values: ['DEMOaBcDeF12'] },
      ],
      foot: ['POWERED BY UPI', 'Google Pay'],
    }
  }
  const year = String(date.getFullYear()).slice(2)
  return {
    app,
    heading: ["BHIM - Bharat's Own Payments App", status],
    amount: rupees(amount, 2),
    summary: [],
    lines: [
      { label: 'Banking Name', values: [to] },
      { label: 'Transaction ID', values: [ref] },
      {
        label: 'Date & Time',
        values: [isDateRead ? `${ordinal(date.getDate())} ${month} ${year}, ${clockOf(date, true)}` : '-'],
      },
      { label: 'To UPI ID', values: [upi] },
      { label: 'Remarks', values: [remarks] },
      { label: 'Debited account', values: [bank, `XXXX${account}`] },
      {
        label: 'Process details',
        values: [
          `Payment initiated by ${from}`,
          `Payment transferred from ${from}'s account`,
          `Payment received by ${to}`,
        ],
      },
    ],
    foot: ['Hide details', 'Split this expense', 'Share screenshot', 'UPI Help'],
  }
}
