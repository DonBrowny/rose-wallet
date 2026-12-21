/** What a format's messages are about, for its icon. */
export type FormatKind = 'cash' | 'card' | 'wallet' | 'bill' | 'received' | 'sent'

// In this order: a cash withdrawal names the card, and "debited ...; SWIGGY credited" is money sent.
const RULES: [FormatKind, RegExp][] = [
  ['cash', /\b(atm|cash)\b/i],
  ['card', /\bcard\b/i],
  ['wallet', /\bwallet\b/i],
  ['bill', /\b(bill|recharge|payment of)\b/i],
  ['sent', /\b(debited|sent|paid|spent|transferred)\b/i],
  ['received', /\b(credited|received|refund)\b/i],
]

/** The kind of a format, from the words of its template. */
export function formatKind(template: string): FormatKind {
  return RULES.find(([, words]) => words.test(template))?.[0] ?? 'sent'
}
