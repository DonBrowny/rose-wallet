// Brain-2: Transaction Fields (rule-based)

import type { Intent } from '@/types/sms/transaction'
import {
  canBeSpendAmount,
  findForeignAmounts,
  isBalanceOrLimitAt,
  startsBalanceOrLimit,
} from '@/utils/pattern/never-the-amount'
import { NOT_A_PAYEE_WORDS } from '@/utils/pattern/says-money-left'

/**
 * Where the generic reader found the merchant. `cue` and `vpa` are its first places; the others are tried only when
 * those find none (#272), so they fill a silence and change no name that the first places read.
 */
export type MerchantPlace = 'cue' | 'vpa' | 'after-date' | 'credited' | 'slashes' | 'info' | 'by'

export interface TxnFields {
  isTransaction: boolean
  intent: Intent
  amount?: { value: number; currency: string; confidence: number }
  bank?: { name: string; confidence: number }
  merchant?: string // best-effort
  datetimeText?: string
  confidence: number

  // debug surface (optional; remove in prod)
  raw: {
    amounts: { text: string; value: number; start: number; end: number }[]
    balances: { text: string; value: number; start: number; end: number }[]
    refs: string[]
    merchantPlace?: MerchantPlace
  }
}

const MONTHS = String.raw`jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec`
// "09-May-26", "09/05/26", "05-09-2026", "01JAN26", "19-Feb-26 19:53", "14-09-26, 10:19:49 PM".
const DATE = String.raw`\b\d{1,2}(?:[-/.]\d{1,2}[-/.]\d{2,4}|[-/.\s]?(?:${MONTHS})[a-z]*[-/.\s]?\d{2,4})\b`
const TIME = String.raw`(?:,?\s*\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm|hrs|ist))?)?`
// Part 1: the "on" after a date, where ICICI names the shop: "spent using ICICI Bank Card XX0000 on 01-May-26 on ONYX
// BAR." The first "on", before the date, is never a place.
const RX_ON_AFTER_DATE = new RegExp(String.raw`${DATE}${TIME}\s+on\s+`, 'gi')
// Words after that "on" that are no shop: a day, a month.
const RX_NOT_A_SHOP_ON =
  /^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\b|^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i

// Part 2: "; NAME credited." in a debit: "debited for Rs 14.00 on 09-May-26; DEMO METRO credited." Both ends are known,
// so the whole text between them is the name, a dot in it included ("A.B. Traders", "M/S A.B. MART").
const RX_SEMI_CREDITED = /;\s*([^;\n]{2,60}?)\s+credited(?=\s*(?:[.;,]|$))/gi
const RX_NOT_A_PAYEE = new RegExp(String.raw`\b(?:${NOT_A_PAYEE_WORDS.join('|')})\b|[\d₹]`, 'i')
// A role, not a name: "; beneficiary credited", "; customer credited". As a part of a name it stays ("CUSTOMER NAME").
const RX_ONLY_A_ROLE =
  /^(?:the\s+)?(?:beneficiary|beneficiaries|customer|remitter|payee|merchant|recipient|receiver|user)$/i

// Part 3: a run of pieces between slashes that starts with a payment rail: "UPI/P2M/481234590757/RAHUL SHARMA",
// "NEFT/ IDFB0000X0000000/BENEFICIARY NAME.", "IMPS:600000000000/Mr SAMPLE NAME." Not inside a word or an address.
const RX_RAIL_RUN = /(?<![\w/.@-])(?:upi|imps|neft|rtgs)\s*[/:]/gi
// Pieces of the run that are no name: the kind of payment, its direction.
const RAIL_PIECES = new Set(['upi', 'imps', 'neft', 'rtgs', 'p2a', 'p2m', 'p2p', 'dr', 'cr', 'debit', 'credit'])

// Words that name no shop: a placeholder, a remark, a kind of payment, money that is not a spend (#272 review). A name
// made only of these, with "of" or "the" between them, is no name: "NA", "Payment", "Collect request", "Reward points",
// "Online payment", "Self transfer", "Salary", "behalf".
const NO_SHOP_WORDS = new Set([
  'na',
  'nil',
  'null',
  'none',
  'others',
  'other',
  'remark',
  'remarks',
  'request',
  'behalf',
  'collect',
  'payment',
  'payments',
  'pay',
  'paid',
  'sent',
  'received',
  'self',
  'transfer',
  'transferred',
  'trf',
  'ift',
  'fund',
  'funds',
  'online',
  'offline',
  'ecommerce',
  'e-commerce',
  'contactless',
  'international',
  'domestic',
  'successful',
  'success',
  'transaction',
  'transactions',
  'txn',
  'purchase',
  'withdrawal',
  'wdl',
  'atm',
  'pos',
  'cash',
  'deposit',
  'debit',
  'credit',
  'interest',
  'int',
  'salary',
  'sal',
  'wallet',
  'points',
  'point',
  'reward',
  'rewards',
  'cashback',
  'refund',
  'reversal',
  'reversed',
  'annual',
  'fee',
  'fees',
  'charge',
  'charges',
  'bill',
  'due',
  'amount',
  'upi',
  'imps',
  'neft',
  'rtgs',
  'of',
  'the',
  'for',
])
// The last word of a name that is a kind of payment: "E-commerce txn", "Debit Card charges", "ATM withdrawal".
const RX_ENDS_AS_NO_SHOP = /\b(?:txn|transactions?|withdrawal|wdl|fees?|charges?|transfer)$/i
// The bank codes that start an IFSC: a piece of a slash run that is one of them is the payee's bank, not the payee.
const IFSC_BANKS = new Set([
  'sbin',
  'hdfc',
  'icic',
  'utib',
  'kkbk',
  'yesb',
  'idfb',
  'punb',
  'barb',
  'cnrb',
  'ubin',
  'bkid',
  'indb',
  'fdrl',
  'ioba',
  'mahb',
  'cbin',
  'idib',
  'ucba',
  'psib',
  'aubl',
  'sibl',
  'karb',
  'kvbl',
  'ciub',
  'dbss',
  'scbl',
  'citi',
  'hsbc',
  'ratn',
  'esfb',
  'ibkl',
  'jaka',
  'tmbl',
  'dlxb',
  'airp',
  'pytm',
  'fino',
  'jsfb',
  'utks',
  'nesf',
  'ujvn',
])

// A piece of a slash run that starts as a remark of the payer's: "PAYMENT FROM PHONE", "Sent using Paytm".
const RX_REMARK = /^(?:payment|paid|pay|sent|transfer|trf|collect|remarks?|note)\b/i

/** Whether a name names no shop: only words of NO_SHOP_WORDS, or ending in a kind of payment. */
function namesNoShop(name: string): boolean {
  const words = name.toLowerCase().replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean)
  return words.every((word) => NO_SHOP_WORDS.has(word)) || RX_ENDS_AS_NO_SHOP.test(name.trim())
}

// What is never a name by itself: an article, a title.
const RX_NOT_A_NAME_ALONE = /^(?:an?|the|mr|mrs|ms|miss|dr|shri|smt|m\/s)$/i

// Words that end a sentence of the bank's, not a name: a piece between slashes or before "credited" that holds one is
// not taken whole.
const RX_NOT_IN_A_NAME =
  /[?!]|\b(?:not|call|sms|dial|please|via|ref|txn|card|avl|bal|balance|info|if|block|click|visit)\b/i

// Part 4: "Info: DEMO BAKERY." A rail after it is read as part 3; a code or an EMI is no name.
const RX_INFO = /\binfo\s*:\s*/gi
const RX_NOT_A_SHOP_INFO = /^(?:emi|chq|cheque|ach|nach|si|ecs|int|interest|tax|charges?)\b/i

// Part 5, money in only: "INR 500.00 refunded by DEMO SHOP". For money out "by" is never a place: "debited by 50.0",
// "by SBI Debit Card", "if not done by you".
const RX_BY = /\bby\s+/gi
const RX_NOT_A_SHOP_BY =
  /^(?:you|yourself|self|cheque|chq|cash|transfer|neft|imps|rtgs|upi|mobile|mob|branch|net\s*banking|netbanking|internet|atm|debit|credit|a\/c|ac|acct|account|rs|inr|due|click\w*|tap\w*|visit\w*|log\w*|using|sending|replying|calling)\b/i

export class SMSDataExtractorService {
  private static _instance: SMSDataExtractorService | null = null
  static getInstance() {
    return this._instance ?? (this._instance = new SMSDataExtractorService())
  }
  private constructor() {}

  private BANK_WORDS = [
    'hdfc',
    'icici',
    'sbi',
    'axis',
    'kotak',
    'yes bank',
    'federal',
    'idfc',
    'indusind',
    'canara',
    'union bank',
    'bob',
    'boi',
    'au small finance',
  ]

  // The currency may be followed by a point or a colon: "Rs:151.00", "INR.1,000.00" (#269).
  // Numbers accept Indian comma grouping ("1,23,456") or plain digit runs ("10000") —
  // requiring the comma branch to have at least one group keeps plain runs whole.
  private RX_AMOUNT =
    /(?:(?:\b(?:inr|rs)\s*[.:]\s*|inr\s*|rs\.?\s*|₹\s*))(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?|\b(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?\s*(?:inr|rs)\b|(?:debited|credited|paid|received|transferred|spent|withdrawn|deposited)\s+(?:by|of|for|to|from)?\s*((?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?)/gi
  private RX_ANYNUM = /(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?/
  private RX_BALANCE_CUE = /\b(avl\.?\s*bal|available\s*balance|ledger\s*balance|bal\.?)\b/i
  private RX_UTR_RRN = /\b[0-9A-Z]{10,22}\b/g
  private RX_DATETIME =
    /\b(?:\d{1,2}[:.]\d{2}\s?(?:am|pm)?)|(?:\d{1,2}[\/\-][A-Za-z]{3,9}[\/\-]?\d{0,4})|(?:\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})|(?:\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b\.?\s?\d{1,2}(?:,\s?\d{2,4})?)/gi
  // Lowercase-only: banks print VPAs in lowercase, and this keeps uppercase Info-blob prefixes
  // ("ICCL ZERODHA COIN-zerodhamf@hdfcbank") out of the handle; the alphanumeric first char
  // stops a leading blob dash from joining. Trailing (?!\.[a-z]) rejects e-mail domains
  // ("care@hdfcbank.com") while keeping VPAs at sentence end.
  private RX_VPA = /\b[a-z0-9][a-z0-9._-]+@[a-z]{2,}\b(?!\.[a-z])/
  private RX_LAST4 = /(?:\*{2,}|x{2,})\s?(\d{3,6})\b|\b(\d{4})\b/gi // internal only

  // With the other wordings of money out of #269: "Dr. INR 7.00", "used at NAME for INR 100.00", "Txn Rs.100.00",
  // "has a debit … of Rs 500.00"
  private VERBS_DEBIT =
    /\b(debited|paid|spent|withdrawn|purchased?|sent|transferred|charged|dr|txn|debit|used\s+at|done\s+at)\b/i
  private VERBS_CREDIT = /\b(credited|received|deposited|reversed|refund(?:ed)?)\b/i

  private RX_MERCH_CUE = /\b(?:at|to|from)\s+/gi
  private RX_MASKED_ACCOUNT = /^x+\d/i
  // Tokens that end a merchant name: what follows a name in bank SMS, never part of one.
  private MERCHANT_STOP = new Set([
    'on',
    'via',
    'ref',
    'refno',
    'txn',
    'upi',
    'vpa',
    'avl',
    'available',
    'ledger',
    'ac',
    'acct',
    'account',
    'card',
    'info',
    'not',
    'is',
    'was',
    'has',
    'your',
    'please',
    'sms',
    'call',
    'dial',
    'block',
    'and',
    'or',
    'the',
    'of',
    'by',
    'from',
    'to',
    'at',
    'for',
    'rs',
    'inr',
    'dated',
    'dt',
    'id',
    'no',
    'mobile',
    'number',
    'customer',
    'helpline',
    'linked',
    'using',
    'dispute',
    'clearing',
  ])
  // A cue preceded by call-to-action context ("Call 1800... to report") is boilerplate, not a payee.
  private RX_CTA_CONTEXT = /call|sms|dial|click|visit|quer|dispute/i
  // Channel words that are valid inside a name ("HDFC ATM MG ROAD") but meaningless alone.
  private MERCHANT_NOISE = new Set(['atm', 'upi', 'imps', 'neft', 'rtgs', 'pos', 'netbanking', 'card'])

  private toNumber = (s: string) => {
    const v = Number(s.replace(/,/g, ''))
    return Number.isFinite(v) ? v : NaN
  }
  private pickCurrency = (s: string) => (/₹|inr|rs\b/i.test(s) ? 'INR' : 'INR')
  private windowHas = (hay: string, idx: number, rx: RegExp) =>
    rx.test(hay.slice(Math.max(0, idx - 30), Math.min(hay.length, idx + 30))) ? 1 : 0

  /**
   * Read a merchant-name run starting at `start`: word tokens up to a stop token,
   * a slash/masked-account token, a digit-leading token (dates, refs), or trailing
   * punctuation. Leading punctuation on the first token is skipped ("+MALL", "..STORE").
   * Returns the verbatim slice so callers can locate it in the body.
   */
  private captureNameAt(raw: string, start: number): string | undefined {
    const rx = /\S+/g
    rx.lastIndex = start
    let nameStart = -1
    let end = -1
    for (let count = 0; count < 5; count += 1) {
      const match = rx.exec(raw)
      if (!match) break
      const token = match[0]
      let word = token.replace(/[.,;:!?)'"]+$/, '')
      let offset = 0
      if (count === 0) {
        offset = (word.match(/^[^A-Za-z0-9]+/)?.[0] ?? '').length
        word = word.slice(offset)
      }
      const tildeAt = word.indexOf('~') // tilde-delimited formats fuse the next field onto the name
      if (tildeAt !== -1) word = word.slice(0, tildeAt)
      if (!word || !/^[A-Za-z]/.test(word) || word.includes('/')) break
      if (this.RX_MASKED_ACCOUNT.test(word) || this.MERCHANT_STOP.has(word.toLowerCase())) break
      // "at SHOP New bal: Rs 10" ends before "New"; a shop called NEW BALANCE keeps its name
      if (count > 0 && startsBalanceOrLimit(raw, match.index)) break
      if (nameStart === -1) nameStart = match.index + offset
      end = match.index + offset + word.length
      if (offset + word.length !== token.length) break // token was cut short: the name ends here
    }
    if (end === -1) return undefined
    const name = raw.slice(nameStart, end).trim()
    return name.length >= 2 ? name : undefined
  }

  /** A name the reader may give: not the bank itself, nor a channel word alone. */
  private isPlausibleName(name: string): boolean {
    const lower = name.toLowerCase()
    return !(lower.includes('bank') || this.BANK_WORDS.includes(lower) || this.MERCHANT_NOISE.has(lower))
  }

  /**
   * A name from a place of #272, or undefined when it is plainly none: it starts with a letter, holds no colon ("From:Mr"),
   * is not an amount ("Rs.100.00"), a word such as "an", a title alone ("Mr", cut off at "Mr. SAMPLE NAME") or a payment
   * rail's word ("P2A", "DR"), names no shop ("Payment", "Reward points", "ATM withdrawal": namesNoShop()), and is no
   * bank.
   */
  private checkedName(name: string | undefined): string | undefined {
    if (!name || name.length < 2 || !/^[A-Za-z]/.test(name) || name.includes(':')) return undefined
    if (RX_NOT_A_NAME_ALONE.test(name) || RAIL_PIECES.has(name.toLowerCase()) || /^(?:rs|inr)\b/i.test(name)) {
      return undefined
    }
    if (namesNoShop(name) || IFSC_BANKS.has(name.toLowerCase())) return undefined
    return this.isPlausibleName(name) ? name : undefined
  }

  /** captureNameAt(), checked as a name of a place of #272. */
  private nameAt(raw: string, start: number): string | undefined {
    return this.checkedName(this.captureNameAt(raw, start))
  }

  /**
   * Merchant = the name after the at/to/from cue closest to the transaction amount,
   * skipping bank self-references and call-to-action tails; falls back to a UPI VPA
   * anywhere in the body, and then to the places of #272 (findMerchantElsewhere).
   */
  private findMerchant(
    raw: string,
    amountIdx: number,
    intent: Intent
  ): { name: string; place: MerchantPlace } | undefined {
    const candidates: { name: string; index: number }[] = []
    for (const cue of raw.matchAll(this.RX_MERCH_CUE)) {
      const cueStart = cue.index ?? 0
      if (this.RX_CTA_CONTEXT.test(raw.slice(Math.max(0, cueStart - 25), cueStart))) continue
      const start = cueStart + cue[0].length
      const name = this.captureNameAt(raw, start)
      if (!name || !this.isPlausibleName(name)) continue
      candidates.push({ name, index: start })
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => Math.abs(a.index - amountIdx) - Math.abs(b.index - amountIdx))
      return { name: candidates[0].name, place: 'cue' }
    }
    const vpa = raw.match(this.RX_VPA)?.[0]
    if (vpa) return { name: vpa, place: 'vpa' }
    return this.findMerchantElsewhere(raw, intent)
  }

  /**
   * The places where banks name the shop other than after at/to/from (#272), in this order: after the "on" that
   * follows a date, "; NAME credited", a run of slashes after a payment rail, after "Info:", and, for money in only,
   * after "by". Each refuses what is plainly no name: when in doubt there is none, because a wrong name is worse.
   */
  private findMerchantElsewhere(raw: string, intent: Intent): { name: string; place: MerchantPlace } | undefined {
    const afterDate = this.nameAfterDate(raw)
    if (afterDate) return { name: afterDate, place: 'after-date' }
    if (intent === 'expense') {
      const credited = this.nameBeforeCredited(raw)
      if (credited) return { name: credited, place: 'credited' }
    }
    const slashes = this.nameInRailRun(raw)
    if (slashes) return { name: slashes, place: 'slashes' }
    const info = this.nameAfterInfo(raw)
    if (info) return { name: info, place: 'info' }
    if (intent === 'income') {
      const by = this.nameAfterBy(raw)
      if (by) return { name: by, place: 'by' }
    }
    return undefined
  }

  /** Part 1: "on 09-May-26 on DEMO BAKERY." gives "DEMO BAKERY". */
  private nameAfterDate(raw: string): string | undefined {
    for (const match of raw.matchAll(RX_ON_AFTER_DATE)) {
      const start = (match.index ?? 0) + match[0].length
      if (RX_NOT_A_SHOP_ON.test(raw.slice(start))) continue
      const name = this.nameAt(raw, start)
      if (name) return name
    }
    return undefined
  }

  /** Part 2, money out only: "; DEMO METRO credited." gives "DEMO METRO", and "; DR. DEMO CLINIC credited." all of it. */
  private nameBeforeCredited(raw: string): string | undefined {
    for (const match of raw.matchAll(RX_SEMI_CREDITED)) {
      const name = match[1].trim()
      if (!/^[A-Za-z]/.test(name) || RX_NOT_A_PAYEE.test(name) || RX_ONLY_A_ROLE.test(name)) continue
      if (RX_NOT_IN_A_NAME.test(name) || name.split(/\s+/).length > 6 || !this.checkedName(name)) continue
      return name
    }
    return undefined
  }

  /**
   * Part 3: in a run that starts with a payment rail, the first piece with a name after the reference:
   * "UPI/P2M/481234590757/RAHUL SHARMA Not you?" gives "RAHUL SHARMA". A piece between two slashes is a name as a
   * whole; the last piece ends as a name after a cue does (captureNameAt).
   */
  private nameInRailRun(raw: string): string | undefined {
    for (const match of raw.matchAll(RX_RAIL_RUN)) {
      const name = this.nameInRunAt(raw, (match.index ?? 0) + match[0].length)
      if (name) return name
    }
    return undefined
  }

  private nameInRunAt(raw: string, start: number): string | undefined {
    let at = start
    let sawReference = false
    for (let piece = 0; piece < 6; piece += 1) {
      const slash = raw.indexOf('/', at)
      // A piece ends at the next slash only when no space-free field boundary comes first: "481234590757/RAHUL".
      const lineEnd = raw.slice(at).search(/[\n;]/)
      const closed = slash !== -1 && (lineEnd === -1 || slash < at + lineEnd)
      // The last piece has no known end: it ends as a name after a cue does.
      if (!closed) return sawReference ? this.nameAt(raw, at) : undefined
      const trimmed = raw.slice(at, slash).trim()
      const lower = trimmed.toLowerCase()
      if (!trimmed) return undefined
      if (RAIL_PIECES.has(lower) || this.BANK_WORDS.includes(lower) || lower.includes('bank')) {
        // The kind of payment ("P2M"), its direction or a bank: no name, and no reference.
      } else if (IFSC_BANKS.has(lower) || (!/\d/.test(trimmed) && (namesNoShop(trimmed) || RX_REMARK.test(trimmed)))) {
        // The payee's bank ("SBIN"), a placeholder or a remark ("NA", "PAYMENT FROM PHONE"): the name may come after it.
        // A city ("MUMBAI") can't be told from a name, and is taken.
      } else if (/\d/.test(trimmed) && !/\s/.test(trimmed)) {
        // The reference, or a code such as an IFSC: the name comes after it.
        sawReference = true
      } else {
        if (!sawReference) return undefined
        if (RX_NOT_IN_A_NAME.test(trimmed)) return this.nameAt(raw, at)
        const name = trimmed.replace(/[.,;:]+$/, '')
        return /\d/.test(name) || name.split(/\s+/).length > 6 ? undefined : this.checkedName(name)
      }
      at = slash + 1
    }
    return undefined
  }

  /** Part 4: "Info: DEMO BAKERY. Avl Bal …" gives "DEMO BAKERY"; "Info: NEFT/000000000000/DEMO STORES." is part 3. */
  private nameAfterInfo(raw: string): string | undefined {
    for (const match of raw.matchAll(RX_INFO)) {
      const start = (match.index ?? 0) + match[0].length
      const rest = raw.slice(start)
      const rail = /^(?:upi|imps|neft|rtgs)\s*[/:]/i.exec(rest)
      if (rail) {
        const name = this.nameInRunAt(raw, start + rail[0].length)
        if (name) return name
        continue
      }
      // A code is no name: "EMI 00000000", "S00000000000", "BATCHID:0000".
      if (RX_NOT_A_SHOP_INFO.test(rest) || /^[^\s]*[\d:]/.test(rest.split(/\s/)[0])) continue
      const name = this.nameAt(raw, start)
      if (name) return name
    }
    return undefined
  }

  /** Part 5, money in only: "INR 500.00 refunded by DEMO SHOP" gives "DEMO SHOP". */
  private nameAfterBy(raw: string): string | undefined {
    for (const match of raw.matchAll(RX_BY)) {
      const at = match.index ?? 0
      if (this.RX_CTA_CONTEXT.test(raw.slice(Math.max(0, at - 25), at)) || /\bnot\b[^.]{0,15}$/i.test(raw.slice(0, at)))
        continue
      const start = at + match[0].length
      if (RX_NOT_A_SHOP_BY.test(raw.slice(start))) continue
      const name = this.nameAt(raw, start)
      if (name) return name
    }
    return undefined
  }

  extract(rawText: string, intent: Intent): TxnFields {
    const raw = String(rawText ?? '')
    const lower = raw.toLowerCase()

    // non-transactional intents
    if (intent === 'not_txn') {
      return {
        isTransaction: false,
        intent,
        confidence: 0.99,
        raw: { amounts: [], balances: [], refs: [] },
      }
    }
    // if (intent === 'future_payments') {
    //   const dueAmt = this.findAmounts(raw)[0]
    //   const dt = raw.match(this.RX_DATETIME)?.[0]
    //   return {
    //     isTransaction: false,
    //     intent,
    //     confidence: 0.9,
    //     amount: dueAmt && { value: dueAmt.value, currency: dueAmt.currency, confidence: 0.6 },
    //     datetimeText: dt || undefined,
    //     raw: { amounts: dueAmt ? [dueAmt] : [], balances: [], refs: [], channelHints: [] },
    //   }
    // }

    // txn intents: a balance or a limit is never the amount, nor, in a spend in another currency, a rupee figure
    // that is not given for it (#268)
    const found = this.findAmounts(raw)
    const foreign = findForeignAmounts(raw)
    const amounts = this.dedupeAmounts(found.filter((a) => canBeSpendAmount(raw, a, foreign)))
    const balances = this.dedupeAmounts(found.filter((a) => isBalanceOrLimitAt(raw, a.start)))
    const refs = Array.from(raw.matchAll(this.RX_UTR_RRN), (m) => m[0]).filter((x) => x.length >= 12)
    const bank = this.BANK_WORDS.find((b) => lower.includes(b))
    const datetime = raw.match(this.RX_DATETIME)?.[0] || undefined

    // pick transaction amount (verb proximity beats balance cues)
    let bestAmt = amounts[0]
    let bestScore = -1
    for (const a of amounts) {
      const verbScore = this.windowHas(raw, a.start, intent === 'income' ? this.VERBS_CREDIT : this.VERBS_DEBIT)
      const balPenalty = this.windowHas(raw, a.start, this.RX_BALANCE_CUE)
      const nearDir = this.windowHas(raw, a.start, /\b(to|from|at)\b/i)
      const s = 2 * verbScore + 0.5 * nearDir - 1.5 * balPenalty
      if (s > bestScore) {
        bestScore = s
        bestAmt = a
      }
    }

    const merchant = this.findMerchant(raw, bestAmt?.start ?? 0, intent)

    const amountField = bestAmt && {
      value: bestAmt.value,
      currency: bestAmt.currency,
      confidence: 0.85 - (bestScore < 0 ? 0.2 : 0),
    }
    // const balanceField = balances[0] && { value: balances[0].value, currency: balances[0].currency, confidence: 0.8 }

    // overall confidence
    let conf = amountField ? 0.9 : 0.7
    if (intent === 'income' && this.VERBS_DEBIT.test(raw)) conf -= 0.2
    if (intent === 'expense' && this.VERBS_CREDIT.test(raw)) conf -= 0.2
    conf = Math.max(0.4, Math.min(0.99, conf))

    return {
      isTransaction: true,
      intent,
      amount: amountField,
      bank: bank ? { name: bank.toUpperCase(), confidence: 0.7 } : undefined,
      merchant: merchant?.name || undefined,
      datetimeText: datetime,
      confidence: conf,
      raw: {
        amounts,
        balances,
        refs,
        ...(merchant && { merchantPlace: merchant.place }),
      },
    }
  }

  // helpers
  private findAmounts(raw: string) {
    const out: { text: string; value: number; currency: string; start: number; end: number }[] = []
    for (const m of raw.matchAll(this.RX_AMOUNT)) {
      const text = m[0]
      // Handle capture group for verb-based amounts (e.g., "debited by 60.0")
      const num = m[1] || text.match(this.RX_ANYNUM)?.[0] || ''
      const value = this.toNumber(num)
      if (!Number.isFinite(value)) continue
      out.push({
        text,
        value,
        currency: this.pickCurrency(text),
        start: m.index ?? 0,
        end: (m.index ?? 0) + text.length,
      })
    }
    return out
  }
  private dedupeAmounts(list: { text: string; value: number; currency: string; start: number; end: number }[]) {
    const seen = new Set<string>()
    const out: typeof list = []
    for (const a of list) {
      const k = `${a.value}-${a.currency}`
      if (!seen.has(k)) {
        seen.add(k)
        out.push(a)
      }
    }
    return out
  }
}

export const SMSDataExtractor = SMSDataExtractorService.getInstance()
