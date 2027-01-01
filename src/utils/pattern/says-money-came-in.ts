import { ACCOUNT_DR, CARD_USED_AT, DR_BESIDE_AMOUNT, HAS_A_DEBIT } from './debit-wording'

// Where money can arrive for the user: "A/c", "HDFC Bank account", "card ending 0000", "PayZapp Wallet".
const TO = String.raw`(?:a\/c|ac|acct|account|card|wallet)\b`
// An account of anyone, also one named only by its masked number: "A/c XX1234", "HDFC Bank XX4321".
const ANY_ACCOUNT = String.raw`(?:(?:a\/c|ac|acct|account|card)\b|[x*]+\d)`
// What a sentence may hold: not its end, but the point of an amount ("Rs.345.00").
const SAID = String.raw`(?:[^.;\n]|\.(?=\s*\d))`
// Up to three words between "to your" and the account: "HDFC Bank", "registered bank", "ICICI Bank Credit".
const words = (except: string) => String.raw`(?:(?!(?:${except})\b)[\w*/-]+\s+){0,3}?`

// "credited to your A/c", "credited back to A/c XX0000", "credited to your ICICI Bank Credit Card". "Your" is needed,
// unless the money came back: "credited to a/c XX5678 of RAMESH" and "Credited to merchant account" are the payee's.
const RX_CREDITED_TO = new RegExp(
  String.raw`\bcredited\s+(?:back\s+(?:to|in|into)\s+(?:your\s+|ur\s+)?|(?:to|in|into)\s+(?:your|ur)\s+)${words('beneficiar\\w*|payee')}${TO}`,
  'i'
)
// What is credited in a spend's message, and is not the money: "10 reward points credited to your account",
// "Cashback of Rs.5 credited to your account", "Avl bal credited to your a/c".
const RX_NOT_THE_MONEY = new RegExp(
  String.raw`\b(?:points?|cash\s?back|rewards?|coins?|bal|balance)\b${SAID}{0,30}$`,
  'i'
)
// The user paid: "Paid Rs.500 to PhonePe Wallet", "You have sent Rs.500", "Rs.500 paid to PhonePe Wallet". Not "UPI txn
// paid to DEMO GROCER" in a refund: no amount stands before that "paid". Nor "Sent by AMAZON: refund …" or "Rs.345.00
// paid to you by AMAZON": the money came to the user.
const RX_USER_PAID = new RegExp(
  String.raw`^\s*(?:[\w ]{1,30}:\s*)?(?:paid|sent)\b(?!\s+by\b)|\byou(?:[’']ve|\s+have)?\s+(?:paid|sent)\b|(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d+)?\s+(?:has\s+been\s+|was\s+|successfully\s+)?(?:paid|sent)\s+to\b(?!\s+you\s+by\b)`,
  'i'
)
// A sentence about what may happen, not what did: "Refunds, if any, are credited to the card within 7 days", "Refunds
// are credited to your card in 5-7 working days", "Any refund shall be credited to your card", the refund policy.
const RX_MAY_HAPPEN =
  /\b(?:if\s+any|if\s+applicable|shall|(?:within|in)\s+\d+(?:\s*(?:-|to)\s*\d+)?\s+(?:working\s+|business\s+)?days?|polic(?:y|ies))\b/i
// "transferred to your A/c", "transferred to your registered bank account". Not "to your PPF A/c … via Online Banking":
// the user sent it there from their bank account, so it left one of theirs. The same for other deposits and investments.
const RX_TRANSFERRED_TO_YOU = new RegExp(
  String.raw`\btransferred\s+to\s+your\s+${words('ppf|ssy|nps|rd|fd|deposit|loan|sukanya|recurring|fixed|mutual|mf|demat|sip|investment')}(?:a\/c|ac|acct|account|wallet)\b`,
  'i'
)
// "Received Rs.345.00 in your A/c XX1111", "has been received in your account".
const RX_RECEIVED_IN = new RegExp(
  String.raw`\breceived\b${SAID}{0,40}?\s(?:in|into)\s+your\s+${words('beneficiar\\w*|payee')}${TO}`,
  'i'
)
// A card's bill paid: "we have received a payment of INR 15000.00 for credit card ending 0000".
const RX_CARD_PAYMENT_RECEIVED = new RegExp(
  String.raw`\bwe\s+have\s+received\s+(?:a\s+|your\s+|the\s+)?payment\b${SAID}{0,60}?\bcredit\s*card\b`,
  'i'
)

// Money that reached the payee, which says nothing of the user's own account: "credited to the beneficiary account",
// "Your beneficiary DEMO PAYEE has received Rs. 12,345.00".
const RX_PAYEE_GOT_IT = new RegExp(
  String.raw`\bcredited\s+to\s+(?:the\s+)?beneficiar(?:y|ies)\b|\bbeneficiary\b${SAID}{0,40}?\bhas\s+received\b`,
  'i'
)

// The user's own account was debited in the same message: "A/c XX0000 debited", "Your a/c no. XX0000 is debited",
// "account number ending with 1234 has been debited", "debited from A/c XX0000", "debited your HDFC Bank Credit card".
// Also in #269's wordings: "A/c XX0000 Dr with Rs.500", "Rs.500 Dr. on card 0000", "Card XX0000 used at NAME", "A/c
// XX0000 has a debit by transfer of Rs.300".
const RX_OWN_DEBITED = new RegExp(
  [
    ...DR_BESIDE_AMOUNT,
    ACCOUNT_DR,
    CARD_USED_AT,
    HAS_A_DEBIT,
    String.raw`\b(?:a\/c|ac|acct|account|card)\b\.?\s*(?:(?:no|number)\.?\s*)?(?:ending\s+(?:in\s+|with\s+)?)?(?:[x*\d]+\s*)?(?:is\s+|has\s+been\s+|was\s+|got\s+)?debited\b`,
    String.raw`\bdebited\s+(?:from|to)\s+(?:your\s+)?(?:[\w*/-]+\s+){0,3}?${ANY_ACCOUNT}`,
    String.raw`\bdebited\s+your\b`,
  ].join('|'),
  'i'
)
// Money that left an account, the user's most likely: "sent via IMPS from a/c XX1234", "paid via UPI from A/c XX1234",
// "transferred to your Savings A/c XX5678 from A/c XX1234". Also a card spend: "Thank you for using HDFC Bank Card".
const RX_FROM_AN_ACCOUNT = new RegExp(
  String.raw`\bfrom\s+(?:your\s+|ur\s+)?(?:[\w*/-]+\s+){0,3}?${ANY_ACCOUNT}|\bthank\s+you\s+for\s+using\b`,
  'i'
)

/** The sentences of a message. The point of an amount ("Rs.345.00", "Rs. 5") ends none. */
function sentencesOf(body: string): string[] {
  return body.replace(/\.(?=\s*\d)/g, '\u2024').split(/[.;!?\n]/)
}

/** The money came in to the user, said in this one sentence. */
function saysItCameIn(sentence: string): boolean {
  if (RX_MAY_HAPPEN.test(sentence)) return false
  const credited = RX_CREDITED_TO.exec(sentence)
  if (credited && !RX_NOT_THE_MONEY.test(sentence.slice(0, credited.index))) return true
  return RX_TRANSFERRED_TO_YOU.test(sentence) || RX_RECEIVED_IN.test(sentence)
}

/**
 * The message plainly says that money came in to the user, and nothing that it left an account of theirs: "credited to
 * your A/c", "credited back to A/c", "transferred to your A/c", "received in your A/c", "we have received a payment …
 * credit card". Not plain when an account was debited in it ("A/c XX0000 debited …; NAME credited"), when money left
 * an account or card ("sent from a/c XX1234, credited to a/c XX5678 of RAMESH", "Thank you for using … Card"), when
 * the user paid ("Paid Rs.500 to PhonePe Wallet … credited to your PhonePe wallet"), or
 * when what is credited is points, cashback, or what may happen ("Refunds, if any, are credited…"). Then
 * isTransactionCandidate() keeps its order. When in doubt it is false: a spend that leaves the review is never seen.
 */
export function saysMoneyCameIn(smsBody: string): boolean {
  const body = String(smsBody ?? '')
  if (RX_OWN_DEBITED.test(body)) return false
  if (RX_CARD_PAYMENT_RECEIVED.test(body)) return true
  if (RX_FROM_AN_ACCOUNT.test(body)) return false
  if (RX_USER_PAID.test(body)) return false
  return sentencesOf(body).some(saysItCameIn)
}

/**
 * The message tells only that the payee got the money: "credited to the beneficiary account", "Your beneficiary NAME
 * has received". It says nothing of the user's own account, so it is neither a spend nor money in. Most such messages
 * end a payment that another message told of. Not when the user's own account was debited in it too: that is a spend.
 */
export function saysOnlyPayeeGotIt(smsBody: string): boolean {
  const body = String(smsBody ?? '')
  return RX_PAYEE_GOT_IT.test(body) && !RX_OWN_DEBITED.test(body)
}
