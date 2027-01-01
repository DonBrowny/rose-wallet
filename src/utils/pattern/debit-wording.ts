// The pieces of #269's wordings of money out, for the triage (is-transaction-candidate.ts) and for what says that an
// account of the user's was debited (says-money-came-in.ts).

// A rupee amount: "Rs.151", "Rs:151.00", "INR.1,000.00", "₹ 90", "151 INR".
export const AMOUNT = String.raw`(?:(?:₹|\b(?:rs|inr))\s*[.:]?\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s*(?:inr|rs)\b)`
// A card's or an account's mask: "XX0000", "xxxxx0000", "X0000", "*0000", "0000".
export const MASK = String.raw`(?:no\.?\s*)?[x*]*\d{3,}`
// No balance word shortly before: "Bal INR 8,018.54 Dr." or "outstanding Rs 2,50,000.00 Dr" is a balance of an
// overdraft or a loan, "Available balance in your overdraft account: Rs 50,000.00 Dr" too, and "Total Amount Due: Rs
// 5,000.00 Dr" a bill, not money out.
const NO_BALANCE_BEFORE = String.raw`(?<!\b(?:bal(?:ance)?|outstanding|o\/s|due)\b[^.;]{0,40})`
// "Rs.230.00 Dr. from A/C", "has been Dr with INR 12,345.00", "Dr INR 1,234.00 - AU A/c"
export const DR_BESIDE_AMOUNT = [
  String.raw`${NO_BALANCE_BEFORE}${AMOUNT}\s*\bDr\b`,
  String.raw`${NO_BALANCE_BEFORE}\bDr\b\.?\s*(?:(?:with|by|of|for)\s+)?${AMOUNT}`,
]
// "Acct XXXX0000 Dr. INR 7.00", "A/c XX0000 has been Dr with Rs.500"
export const ACCOUNT_DR = String.raw`\b(?:a\/c|ac|acct|account)\.?\s*${MASK}\s+(?:(?:has|have)\s+been\s+|is\s+)?Dr\b`
// "Card XX0000 used at NAME", "by Debit Card X0000 done at NAME"
export const CARD_USED_AT = String.raw`card\s+(?:ending\s+(?:in\s+)?)?${MASK}\s+(?:(?:has\s+been|was|is)\s+)?(?:used|done)\s+at\b`
// "A/c XX0000 has a debit by transfer of Rs 500.00"
export const HAS_A_DEBIT = String.raw`\bhas\s+a\s+debit\b[\s\S]{0,40}?\b(?:of|for)\s+${AMOUNT}`
