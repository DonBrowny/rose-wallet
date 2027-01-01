const ACCOUNT = String.raw`(?:a\/c|ac|acct|account)\b`
// "HDFC Bank", "Kotak Mahindra Bank".
const BANK = String.raw`(?:[a-z]+\s+){1,2}bank\s+`

// "from A/c XX4321", "from HDFC Bank A/C *4321", "from HDFC Bank XX4321". Not "from DEMO USER".
const RX_FROM_ACCOUNT = new RegExp(
  String.raw`\bfrom\s+(?:your\s+)?(?:(?:${BANK})?(?:${ACCOUNT}|card\b|wallet\b)|${BANK}[x*]+\d)`,
  'i'
)
const RX_FROM = /\bfrom\b/i

// Words for money that leaves an account, whoever tells of it.
const RX_LEFT = /\b(?:debited|spent|withdrawn|deducted)\b/i
// Words for money on its way, in either direction: they count only with the account it left, or as what the user did.
const RX_MOVED = /\b(?:sent|paid|paying|transferred|transfer|payment)\b/i
const RX_USER_DID = /(?:^\s*(?:amt\s+)?|\byou(?:[’']ve|\s+have)?\s+)(?:sent|paid|transferred)\s+(?:₹|rs\b|inr\b)/i
const RX_BY_SOMEONE = /\b(?:sent|paid|transferred|transfer|payment)\s+by\b/i

// "to your A/c", "in A/c XX1111", "to HDFC Bank A/c XX1111", "sent you". Also where the money went to someone else's
// account: the message does not tell whose it is.
const RX_ARRIVED = new RegExp(
  String.raw`\b(?:to|in|into)\s+(?:you\b|ur\b|your\b|(?:(?!from\b|via\b|using\b|by\b|on\b)[\w*]+\s+){0,3}?${ACCOUNT})|\b(?:sent|paid|transferred)\s+you\b`,
  'i'
)
const RX_CAME_BACK =
  /credited|\b(?:received|deposited|cash\s?back|back|reverted|restored|reimbursed|adjusted|released|settled)\b/i
/**
 * Words that say the text before "credited" is no payee: the money itself, the user's own account, a verb. One list for
 * `saysMoneyLeft()` and for the generic reader's "; NAME credited" (`SMSDataExtractor`, #272). Each is matched as a
 * whole word; "a/c" is written for a regular expression.
 */
export const NOT_A_PAYEE_WORDS = [
  'is',
  'was',
  'are',
  'has',
  'have',
  'been',
  'being',
  'now',
  'you',
  'your',
  'ur',
  'a\\/c',
  'ac',
  'acct',
  'account',
  'amount',
  'amt',
  'money',
  'it',
  'same',
  'sum',
  'rs',
  'inr',
  'back',
  'cashback',
  'refund',
  'reversal',
] as const

// The one place where "credited" is about the other side: "debited for Rs 345.00 on 18-Aug-26; DEMO GROCER credited."
const RX_PAYEE_CREDITED = new RegExp(
  String.raw`;\s*(?!(?:[^;.\d]*\b)?(?:${NOT_A_PAYEE_WORDS.join('|')})\b)[^;.\d₹]+\scredited(?=\s*(?:[.;]|$))`,
  'gi'
)

/**
 * The message plainly says that money left the user's account, and nothing that sounds as if it came in or came back:
 * "credited", "received", "to your A/c". For linking a message without a question (findKnownSpends), after
 * isCompletedSpend(), which is less strict: there the user sees the new expense. When in doubt it is false. That costs a
 * question, and a refund that is linked without a word is one the user never hears of.
 */
export function saysMoneyLeft(smsBody: string): boolean {
  const said = smsBody.replace(RX_PAYEE_CREDITED, ' ')
  if (RX_CAME_BACK.test(said) || RX_ARRIVED.test(said) || RX_BY_SOMEONE.test(said)) return false
  if (RX_FROM.test(said)) return RX_FROM_ACCOUNT.test(said) && (RX_LEFT.test(said) || RX_MOVED.test(said))
  return RX_LEFT.test(said) || RX_USER_DID.test(said)
}
