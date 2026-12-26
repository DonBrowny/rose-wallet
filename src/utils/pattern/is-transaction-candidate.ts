import { TRANSACTION_TYPE, type TransactionType } from '@/db/schema'

const RX_FAILURE = /\b(failed|declined|rejected|unsuccessful|could\s+not\s+be\s+processed)\b/i
const RX_FUTURE =
  /\b(will\s+be\s+(?:debited|credited|charged)|scheduled\s+(?:on|for)|autopay|auto[-\s]?pay|standing\s+instruction|due\s+(?:on|by)|total\s+(?:amount\s+)?due|min(?:imum)?\s+(?:amount\s+)?due|payment\s+reminder)\b/i
const RX_DEBIT_VERB =
  /\b(debited|paid|paying|spent|purchased?|withdraw(?:n|al)|sent|transferred|charged|deducted|money\s+transfer|payment\s+successful|thank\s+you\s+for\s+using)\b/i
const RX_CREDIT_VERB = /\b(credited|received|deposited|refund(?:ed)?|cashback|reversed)\b/i
// The money came back, has not left yet, or never did. "Credited" is not here: banks write "debited; SWIGGY credited".
const RX_NOT_SPENT =
  /\b(revers(?:ed|al)|refund\w*|cancel(?:l?ed|lation)|pending|on\s+hold|initiated|in\s+(?:process|progress)|(?:under|being)\s+process\w*|request(?:ed|s)|returned|rolled\s+back|voided|charge\s?back|timed\s+out|expired|bounced|dishonou?red|denied|fail(?:s|ure)|(?:will|shall|would|to)\s+be\s+(?:debited|deducted|charged|paid|processed)|not\s+(?:yet\s+|been\s+)*(?:debited|deducted|charged|paid|processed|completed|successful))\b/i
const RX_AMOUNT_CUE =
  /(?:₹|rs\.?|inr)\s*\d|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:inr|rs)\b|\b(?:debited|credited|paid|received|charged)\s+(?:by|of|for|with)?\s*(?:₹|rs\.?|inr)?\s*\d/i

/**
 * Cheap rule-based triage: does this SMS look like a completed transaction?
 * Returns the transaction direction, or null for OTPs, promos, balance alerts,
 * failures, and future/scheduled payments. Deliberately permissive — a false
 * positive becomes a pattern the user rejects once; a false negative is invisible.
 */
export function isTransactionCandidate(smsBody: string): TransactionType | null {
  const body = String(smsBody ?? '')
  if (!body.trim()) return null

  if (RX_FAILURE.test(body)) return null
  if (RX_FUTURE.test(body)) return null
  if (!RX_AMOUNT_CUE.test(body)) return null

  if (RX_DEBIT_VERB.test(body)) return TRANSACTION_TYPE.Debit
  if (RX_CREDIT_VERB.test(body)) return TRANSACTION_TYPE.Credit
  return null
}

/** The SMS says that money was spent, and nothing that puts it in doubt: a reversal, a refund, a payment on hold. */
export function isCompletedSpend(smsBody: string): boolean {
  return isTransactionCandidate(smsBody) === TRANSACTION_TYPE.Debit && !RX_NOT_SPENT.test(smsBody)
}
