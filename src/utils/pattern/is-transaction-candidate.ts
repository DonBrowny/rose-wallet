import { TRANSACTION_TYPE, type TransactionType } from '@/db/schema'
import { ACCOUNT_DR, AMOUNT, CARD_USED_AT, DR_BESIDE_AMOUNT, HAS_A_DEBIT, MASK } from './debit-wording'
import { saysMoneyCameIn, saysOnlyPayeeGotIt } from './says-money-came-in'

const RX_FAILURE = /\b(failed|declined|rejected|unsuccessful|could\s+not\s+be\s+processed)\b/i
// A payment to come, or a reminder of one: such a message never tells of a finished payment.
const RX_FUTURE =
  /\b(will\s+be\s+(?:debited|charged|deducted)|scheduled\s+(?:on|for)|due\s+(?:on|by)|min(?:imum)?\s+(?:amount\s+)?due|payment\s+reminder)\b/i
// Words of a payment to come that a bank also writes under a finished one: "debited with Rs. 12345 … and account
// XX0001 will be credited" (#269). They drop a message only when it tells of no finished debit (RX_FINISHED_DEBIT), and
// a message with them is never a completed spend: it waits for the user, as #207 has it for the next auto debit.
const RX_LATER = /\b(will\s+be\s+credited|autopay|auto[-\s]?pay|standing\s+instruction|total\s+(?:amount\s+)?due)\b/i
// A finished debit of the user: "debited", "spent", "withdrawn" or "deducted" with its amount, not after "will be".
// "Paid" is not enough: a bill reminder ends with "Ignore if paid".
const FINISHED_VERB = String.raw`(?<!\b(?:will|shall|to)\s+be\s+(?:auto(?:matically)?[-\s]*)?)\b(?:debited|spent|withdrawn|deducted)\b`
const RX_FINISHED_DEBIT = new RegExp(
  [
    String.raw`${FINISHED_VERB}\s*(?:(?:by|of|for|with)\b)?\s*[:\-]?\s*${AMOUNT}`,
    String.raw`${AMOUNT}(?:\s+\S+){0,3}?\s+(?:(?:has|have)\s+been\s+|is\s+|was\s+)?${FINISHED_VERB}`,
    // "Dr" and "used at" too, for a card spend with "Total due" under it: "Card xx0000 used at NAME for INR 100.00 …
    // Total due INR 5,000.00"
    ...DR_BESIDE_AMOUNT,
    CARD_USED_AT,
  ].join('|'),
  'i'
)
// A payment to come, also named under one that is finished: "Rs.299 debited … Next payment will be auto debited on 01-Jan".
const RX_AUTO_DEBIT_TO_COME = /\bwill\s+be\s+auto(?:matically)?[-\s]*(?:debited|credited|charged)\b/gi
const RX_DEBIT_VERB =
  /\b(debited|paid|paying|spent|purchased?|withdraw(?:n|al)|sent|transferred|charged|deducted|money\s+transfer|payment\s+successful|thank\s+you\s+for\s+using)\b/i
const RX_CREDIT_VERB = /\b(credited|received|deposited|refund(?:ed)?|cashback|reversed)\b/i
// The money came back, has not left yet, or never did. "Credited" is not here: banks write "debited; SWIGGY credited".
const RX_NOT_SPENT =
  /\b(revers(?:ed|al)|refund\w*|cancel(?:l?ed|lation)|pending|on\s+hold|initiated|in\s+(?:process|progress)|(?:under|being)\s+process\w*|request(?:ed|s)|returned|rolled\s+back|voided|charge\s?back|timed\s+out|expired|bounced|dishonou?red|denied|fail(?:s|ure)|(?:will|shall|would|to)\s+be\s+(?:auto(?:matically)?[-\s]*)?(?:debited|deducted|charged|paid|processed)|not\s+(?:yet\s+|been\s+)*(?:debited|deducted|charged|paid|processed|completed|successful))\b/i
const RX_AMOUNT_CUE =
  /(?:₹|rs\.?|inr)\s*\d|\b(?:rs|inr)\s*[.:]\s*\d|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:inr|rs)\b|\b(?:debited|credited|paid|received|charged)\s+(?:by|of|for|with)?\s*(?:₹|rs\.?|inr)?\s*\d/i
// A one-time password: a message with one tells of a payment being made, not of a finished one.
const RX_OTP = /\b(?:otp|one[-\s]time\s+password)\b/i
// Other wordings of money out (#269), never beside an OTP. "Dr" only beside an amount or an account, never in a name
// ("credited by Dr. NAME"); "used at" only after a card ("Your card can now be used at" is no payment).
const RX_DEBIT_WORDING = new RegExp(
  [
    ...DR_BESIDE_AMOUNT,
    ACCOUNT_DR,
    CARD_USED_AT,
    // "Txn Rs.100.00 On HDFC Bank Card 0000 At NAME"
    String.raw`\btxn\s+(?:of\s+)?${AMOUNT}[\s\S]{0,60}?card\s+${MASK}\s+at\b`,
    HAS_A_DEBIT,
  ].join('|'),
  'i'
)
// Words that the money came back, which outweigh #269's wordings: "You've received a reversal of your transaction of
// Rs. 100.00 done at NAME", "Refund of Rs.500 for Card XX0000 used at NAME". Not "credited" or "cashback" alone: a spend
// in those wordings may say "Rs.5 cashback credited to your account" under it.
const RX_CAME_BACK = /\b(?:revers(?:ed|al)|refund\w*|credited\s+back|deposited)\b/i

/**
 * #269's wording of money out comes before any word of money in: "Rs.500 Dr. on card 0000 at NAME. Rs.5 cashback
 * credited". A message that begins with the money in is about that: "Rs.500 cashback credited for Card XX0000 used at
 * NAME".
 */
function saysDebitFirst(body: string): boolean {
  const credit = body.search(RX_CREDIT_VERB)
  return credit < 0 || body.search(RX_DEBIT_WORDING) < credit
}

/**
 * Cheap rule-based triage: does this SMS look like a completed transaction?
 * Returns the transaction direction, or null for OTPs, promos, balance alerts,
 * failures, and future/scheduled payments. An auto debit to come does not count
 * as one: only what else the message says. Nor do "will be credited", "autopay", "standing instruction" and "total
 * due" under a finished debit of the user (#269). Money that plainly came in to the user is money in, also when the
 * message says "debited" too ("credited back to A/c … for UPI txn debited"), and a message that tells only that the
 * payee got it is neither (says-money-came-in.ts, #271). Otherwise a money-out word first; then #269's wordings of money
 * out, unless the money came back ("reversal", "refund") or a word for money in comes first: a word for money in
 * after them, as "Rs.5 cashback credited", does not outweigh them; then a money-in word.
 * Deliberately permissive — a false positive becomes a pattern the user rejects once; a false negative is invisible.
 */
export function isTransactionCandidate(smsBody: string): TransactionType | null {
  const body = String(smsBody ?? '').replace(RX_AUTO_DEBIT_TO_COME, ' ')
  if (!body.trim()) return null

  if (RX_FAILURE.test(body)) return null
  if (RX_FUTURE.test(body)) return null
  if (RX_LATER.test(body) && !RX_FINISHED_DEBIT.test(body)) return null
  if (!RX_AMOUNT_CUE.test(body)) return null

  if (saysOnlyPayeeGotIt(body)) return null
  if (saysMoneyCameIn(body)) return TRANSACTION_TYPE.Credit
  if (RX_DEBIT_VERB.test(body)) return TRANSACTION_TYPE.Debit
  const saysDebit = RX_DEBIT_WORDING.test(body) && !RX_OTP.test(body)
  if (saysDebit && !RX_CAME_BACK.test(body) && saysDebitFirst(body)) return TRANSACTION_TYPE.Debit
  if (RX_CREDIT_VERB.test(body)) return TRANSACTION_TYPE.Credit
  return saysDebit ? TRANSACTION_TYPE.Debit : null
}

// What banks print under every message, about what could happen: "If not initiated by you, call …", "Bank never requests
// OTP", "For cancellation or refund queries call …".
const RX_FOOTER = [
  /\bnot\s+(?:been\s+)?(?:initiated|requested)\s+by\s+you\b/gi,
  /\byou\s+(?:have\s+)?not\s+(?:initiated|requested)\b/gi,
  /\bnever\s+requests\b/gi,
  /\bfor\s+(?:any\s+)?(?:cancellations?|refunds?|reversals?)(?:\s*(?:\/|,|&|\bor\b|\band\b)\s*(?:cancellations?|refunds?|reversals?))*\s+(?:related\s+)?quer(?:y|ies)\b/gi,
]

// A name that says what happened to the payment: "SWIGGY has been reversed", "Refund Swiggy".
const RX_OUTCOME_IN_NAME = /\b(?:is|was|were|has|have|been|being|not|revers\w*|refund\w*|charge\s?back|fail\w*)\b/i

/**
 * The message without the merchant's name, when a word in it would put the payment in doubt: "The Returned Soldier
 * Cafe". Not when the name may hold what happened to the payment, which a wrong reading can put there.
 */
function withoutMerchant(body: string, merchantName: string): string {
  const words = merchantName.trim().split(/\s+/)
  if (!RX_NOT_SPENT.test(merchantName)) return body
  if ([RX_OUTCOME_IN_NAME, RX_FAILURE, RX_FUTURE, RX_LATER].some((outcome) => outcome.test(merchantName))) return body
  if (RX_NOT_SPENT.test(words[words.length - 1])) return body
  const name = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')
  return body.replace(new RegExp(name, 'gi'), ' ')
}

/**
 * The SMS says that money was spent, and nothing that puts it in doubt: a reversal, a refund, a payment on hold. The
 * merchant's name and the bank's standing advice don't count. When in doubt it is not.
 */
export function isCompletedSpend(smsBody: string, merchantName = ''): boolean {
  const said = RX_FOOTER.reduce((text, footer) => text.replace(footer, ' '), withoutMerchant(smsBody, merchantName))
  if (isTransactionCandidate(said) !== TRANSACTION_TYPE.Debit) return false
  if (RX_NOT_SPENT.test(said) || RX_LATER.test(said)) return false
  // A spend told only in #269's wordings beside a word of money in may be money in after all: it waits for the user.
  return RX_DEBIT_VERB.test(said) || !RX_CREDIT_VERB.test(said)
}
