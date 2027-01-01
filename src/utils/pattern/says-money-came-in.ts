// Where money can arrive for the user: "A/c", "HDFC Bank account", "card ending 0000", "PayZapp Wallet".
const TO = String.raw`(?:a\/c|ac|acct|account|card|wallet)\b`
// What a sentence may hold: not its end, but the point of an amount ("Rs.345.00").
const SAID = String.raw`(?:[^.;\n]|\.(?=\s*\d))`
// Up to three words between "to your" and the account: "HDFC Bank", "registered bank", "ICICI Bank Credit".
const words = (except: string) => String.raw`(?:(?!(?:${except})\b)[\w*/-]+\s+){0,3}?`

// "credited to your A/c", "credited back to A/c XX0000", "credited to ICICI Bank Credit Card". Not "to beneficiary A/c".
const RX_CREDITED_TO = new RegExp(
  String.raw`\bcredited\s+(?:back\s+)?(?:to|in|into)\s+(?:your\s+|ur\s+)?${words('beneficiar\\w*|payee')}${TO}`,
  'i'
)
// What is credited in a spend's message, and is not the money: "10 reward points credited to your account".
const RX_NOT_THE_MONEY = /\b(?:points?|cash\s?back|rewards?|coins?)\b[^.;\d]{0,20}$/i
// "transferred to your A/c", "transferred to your registered bank account". Not "to your PPF A/c … via Online Banking":
// the user sent it there from their bank account, so it left one of theirs.
const RX_TRANSFERRED_TO_YOU = new RegExp(
  String.raw`\btransferred\s+to\s+your\s+${words('ppf|ssy|nps|rd|fd|deposit|loan|sukanya|recurring|fixed')}(?:a\/c|ac|acct|account|wallet)\b`,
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
// "debited from A/c XX0000", "debited from HDFC Bank XX4321", "debited your HDFC Bank Credit card".
const RX_OWN_DEBITED = new RegExp(
  [
    String.raw`\b(?:a\/c|ac|acct|account|card)\b\.?\s*(?:(?:no|number)\.?\s*|ending\s+(?:in\s+|with\s+)?)?(?:[x*\d]+\s*)?(?:is\s+|has\s+been\s+|was\s+|got\s+)?debited\b`,
    String.raw`\bdebited\s+(?:from|to)\s+(?:your\s+)?(?:[\w*/-]+\s+){0,3}?(?:(?:a\/c|ac|acct|account|card)\b|[x*]+\d)`,
    String.raw`\bdebited\s+your\b`,
  ].join('|'),
  'i'
)

function isCreditedToTheUser(body: string): boolean {
  const credited = RX_CREDITED_TO.exec(body)
  return !!credited && !RX_NOT_THE_MONEY.test(body.slice(0, credited.index))
}

/**
 * The message plainly says that money came in to the user: "credited to your A/c", "credited back to A/c",
 * "transferred to your A/c", "received in your A/c", "we have received a payment … credit card". Never when the
 * user's own account was debited in the same message ("A/c XX0000 debited …; NAME credited", "debited from A/c XX0000 to
 * A/c XX0001"): then it is not plain, and isTransactionCandidate() keeps its order. When in doubt it is false.
 */
export function saysMoneyCameIn(smsBody: string): boolean {
  const body = String(smsBody ?? '')
  if (RX_OWN_DEBITED.test(body)) return false
  return (
    isCreditedToTheUser(body) ||
    RX_TRANSFERRED_TO_YOU.test(body) ||
    RX_RECEIVED_IN.test(body) ||
    RX_CARD_PAYMENT_RECEIVED.test(body)
  )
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
