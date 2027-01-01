/**
 * Figures in a bank message that are never the amount of a spend (#268): a balance or a card's limit, and, in a
 * spend in another currency, every rupee figure that is not given for that same spend.
 *
 * Pure functions on the message text, shared by the generic reader (`SMSDataExtractor.extract()`) and the reading of
 * a message format (`readWithTemplate()`).
 */

/** Where a figure stands in a message: from `start`, up to `end`. */
export interface FigureSpan {
  start: number
  end: number
}

// The word that names a balance or a limit. "outstanding" only as "outstanding is" or "outstanding:": "payment of
// Rs 500 against the outstanding" is a payment.
const CUE = String.raw`(?:\b(?:lmt|limit|bal|balance)\b|\boutstanding(?=\s*(?:is\b|:)))`

// An account, a card or a date between the word and the figure: "passbook balance against ABCD000 is", "Avl Bal in
// A/c XX1234 is", "Avl Bal as on 12-05-26:".
const QUALIFIER = String.raw`(?:\s+(?:against|for|in|on|of|as\s+on)\s+(?:(?:a\/c|ac|acct|account|card|uan)\s*)?(?:no\.?\s*)?[\w*\/\-:.]*\d[\w*\/\-:.]*(?![\w*\/\-:.]))`

// What may stand between the word, or its qualifiers, and the figure: punctuation, "is", and the currency.
const CONNECTOR = String.raw`[\s:.\-=]*(?:(?:is|was|of|now|amt|amount)\b[\s:.\-=]*)*(?:(?:inr|rs)\b\.?[\s:.\-=]*|₹\s*)?`

const LEADS_TO_FIGURE = new RegExp(String.raw`${CUE}${QUALIFIER}{0,2}${CONNECTOR}$`, 'i')

/** The longest text before a figure that can hold the words that lead to it. */
const LOOK_BACK = 90

/**
 * Whether the words that lead to a figure name a balance or a limit: "Avl Lmt: INR", "Avbl Limit", "Available
 * limit is", "credit limit is", "Limit Rs", "passbook balance … is", "Avl Bal", "New bal :INR", "outstanding is".
 * `textBefore` is the message up to the figure (the figure may or may not start with its currency). Only the words
 * right before the figure count: a limit later in the message does not touch a figure before it.
 */
export function leadsToBalanceOrLimit(textBefore: string): boolean {
  return LEADS_TO_FIGURE.test(textBefore.slice(-LOOK_BACK))
}

/** Whether the figure that starts at `start` in `body` is a balance or a limit. */
export function isBalanceOrLimitAt(body: string, start: number): boolean {
  return leadsToBalanceOrLimit(body.slice(0, start))
}

// The currencies a bank names on a card spend abroad. INR is the rupee, and not among them.
const FOREIGN_CODES = [
  'USD',
  'EUR',
  'GBP',
  'SGD',
  'THB',
  'AED',
  'AUD',
  'CAD',
  'CHF',
  'JPY',
  'CNY',
  'HKD',
  'MYR',
  'NZD',
  'SAR',
  'QAR',
  'KWD',
  'OMR',
  'BHD',
  'LKR',
  'NPR',
  'BDT',
  'IDR',
  'PHP',
  'VND',
  'KRW',
  'ZAR',
  'SEK',
  'NOK',
  'DKK',
  'TRY',
  'RUB',
  'MVR',
]
const CODE = `(?:${FOREIGN_CODES.join('|')})`
const NUMBER = String.raw`\d[\d,]*(?:\.\d+)?`
const RX_FOREIGN = new RegExp(String.raw`\b${CODE}\s?${NUMBER}|\b${NUMBER}\s?${CODE}\b|[$€£]\s?${NUMBER}`, 'g')

/** The figures in another currency, each with its code: "SGD 100.00", "42.50 USD", "$5.90". */
export function findForeignAmounts(body: string): FigureSpan[] {
  return Array.from(body.matchAll(RX_FOREIGN), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }))
}

// A rupee figure is given for the same spend only when nothing but a bracket or a sign stands between the two:
// "USD 10.00 (INR 850.00)", "USD 12.00 | Rs. 1,000.00", "INR 850.00 (USD 10.00)".
const PLAINLY_BESIDE = /^[\s(|/=~:-]*$/

/**
 * Whether a rupee figure may be the amount of a spend in another currency: only when it stands plainly beside a
 * foreign figure, as the rupees the bank gives for it. Anything else, a limit or "due INR 50.00", is not the spend.
 */
export function isRupeesOfForeignSpend(body: string, figure: FigureSpan, foreign: readonly FigureSpan[]): boolean {
  return foreign.some((each) => {
    if (each.end <= figure.start) return PLAINLY_BESIDE.test(body.slice(each.end, figure.start))
    if (figure.end <= each.start) return PLAINLY_BESIDE.test(body.slice(figure.end, each.start))
    return false
  })
}

/**
 * Whether a rupee figure can be the amount of a spend at all: it is no balance or limit, and it is no other figure of
 * a spend in another currency. A message is such a spend for a rupee figure when a foreign figure stands before it
 * ("SGD 100.00 spent … Avbl Limit: INR 99999.9"); then only the rupees given plainly for it count. A foreign figure
 * after the rupees is what they bought or a promotion: "Rs.8,500 debited to load your Forex Card with USD 100",
 * "charged INR 1,234.56 for USD 14.99", "Get $5 off". `foreign` is `findForeignAmounts(body)`.
 */
export function canBeSpendAmount(body: string, figure: FigureSpan, foreign = findForeignAmounts(body)): boolean {
  if (isBalanceOrLimitAt(body, figure.start)) return false
  if (isRupeesOfForeignSpend(body, figure, foreign)) return true
  return !foreign.some((each) => each.start < figure.start)
}

// A merchant's name ends where a balance or a limit begins: "at SHOP Avl Lmt INR 5,000", "to SHOP New bal: Rs 10".
const STARTS_BALANCE_OR_LIMIT = new RegExp(
  String.raw`^(?:(?:avl|avbl|avail|available|new|ledger|passbook|current|closing|total|credit|clear)\.?\s+)*${CUE}${QUALIFIER}{0,2}${CONNECTOR}\d`,
  'i'
)

/** Whether a balance or a limit, with its figure, starts at `start` in `body`. A shop called NEW BALANCE does not. */
export function startsBalanceOrLimit(body: string, start: number): boolean {
  return STARTS_BALANCE_OR_LIMIT.test(body.slice(start, start + LOOK_BACK))
}
