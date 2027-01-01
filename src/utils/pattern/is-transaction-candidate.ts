import { TRANSACTION_TYPE, type TransactionType } from '@/db/schema'
import { saysMoneyCameIn, saysOnlyPayeeGotIt } from './says-money-came-in'

const RX_FAILURE = /\b(failed|declined|rejected|unsuccessful|could\s+not\s+be\s+processed)\b/i
const RX_FUTURE =
  /\b(will\s+be\s+(?:debited|credited|charged)|scheduled\s+(?:on|for)|autopay|auto[-\s]?pay|standing\s+instruction|due\s+(?:on|by)|total\s+(?:amount\s+)?due|min(?:imum)?\s+(?:amount\s+)?due|payment\s+reminder)\b/i
// A payment to come, also named under one that is finished: "Rs.299 debited … Next payment will be auto debited on 01-Jan".
const RX_AUTO_DEBIT_TO_COME = /\bwill\s+be\s+auto(?:matically)?[-\s]*(?:debited|credited|charged)\b/gi
const RX_DEBIT_VERB =
  /\b(debited|paid|paying|spent|purchased?|withdraw(?:n|al)|sent|transferred|charged|deducted|money\s+transfer|payment\s+successful|thank\s+you\s+for\s+using)\b/i
const RX_CREDIT_VERB = /\b(credited|received|deposited|refund(?:ed)?|cashback|reversed)\b/i
// The money came back, has not left yet, or never did. "Credited" is not here: banks write "debited; SWIGGY credited".
const RX_NOT_SPENT =
  /\b(revers(?:ed|al)|refund\w*|cancel(?:l?ed|lation)|pending|on\s+hold|initiated|in\s+(?:process|progress)|(?:under|being)\s+process\w*|request(?:ed|s)|returned|rolled\s+back|voided|charge\s?back|timed\s+out|expired|bounced|dishonou?red|denied|fail(?:s|ure)|(?:will|shall|would|to)\s+be\s+(?:auto(?:matically)?[-\s]*)?(?:debited|deducted|charged|paid|processed)|not\s+(?:yet\s+|been\s+)*(?:debited|deducted|charged|paid|processed|completed|successful))\b/i
const RX_AMOUNT_CUE =
  /(?:₹|rs\.?|inr)\s*\d|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:inr|rs)\b|\b(?:debited|credited|paid|received|charged)\s+(?:by|of|for|with)?\s*(?:₹|rs\.?|inr)?\s*\d/i

/**
 * Cheap rule-based triage: does this SMS look like a completed transaction?
 * Returns the transaction direction, or null for OTPs, promos, balance alerts,
 * failures, and future/scheduled payments. An auto debit to come does not count
 * as one: only what else the message says. Money that plainly came in to the user is money in, also when the message
 * says "debited" too ("credited back to A/c … for UPI txn debited"), and a message that tells only that the payee got it
 * is neither (says-money-came-in.ts). Otherwise a money-out word first, then a money-in word. Deliberately permissive —
 * a false positive becomes a pattern the user rejects once; a false negative is invisible.
 */
export function isTransactionCandidate(smsBody: string): TransactionType | null {
  const body = String(smsBody ?? '').replace(RX_AUTO_DEBIT_TO_COME, ' ')
  if (!body.trim()) return null

  if (RX_FAILURE.test(body)) return null
  if (RX_FUTURE.test(body)) return null
  if (!RX_AMOUNT_CUE.test(body)) return null

  if (saysOnlyPayeeGotIt(body)) return null
  if (saysMoneyCameIn(body)) return TRANSACTION_TYPE.Credit
  if (RX_DEBIT_VERB.test(body)) return TRANSACTION_TYPE.Debit
  if (RX_CREDIT_VERB.test(body)) return TRANSACTION_TYPE.Credit
  return null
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
  if ([RX_OUTCOME_IN_NAME, RX_FAILURE, RX_FUTURE].some((outcome) => outcome.test(merchantName))) return body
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
  return isTransactionCandidate(said) === TRANSACTION_TYPE.Debit && !RX_NOT_SPENT.test(said)
}
