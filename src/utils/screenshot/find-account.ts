import type { ImageLine } from '@/types/read-image'
import type { PaymentDirection } from '@/types/read-payment'
import { valuesAt, withZeros } from './receipt-text'

export interface FoundAccount {
  bank: string | null
  account: string | null
}

/** BHIM: the bank and "XXXX4321" under it. */
const ACCOUNT_LABEL = /^(?:debited|credited) account\b[:\s]*/i
const MASKED = /^(.*?)\s*[x*•.]{2,}\s*(\d{3,4})$/i
/** Google Pay: "Axis Bank 4321". */
const BANK_AND_DIGITS = /^(?!(?:to|from)\b)(.*\p{L}.*?)\s+(?:[x*•.]+\s*)?(\d{4})$/iu
/** Google Pay: "From: ASHA VERMA (Axis Bank)". */
const PAYER_BANK = { paid: /^from\b.*\((.+)\)$/i, received: /^to\b.*\((.+)\)$/i }

const nameOrNull = (name: string | undefined) => (name && /\p{L}{2}/u.test(name) ? name.trim() : null)

/** The user's own bank and the last digits of the account. */
export function findAccount(lines: readonly ImageLine[], direction: PaymentDirection | null): FoundAccount {
  const under = valuesAt(ACCOUNT_LABEL, lines)[0]
  if (under) {
    const texts = under.lines.map((line) => (under.lines.length > 1 ? line.text : under.text))
    const masked = texts.map((text) => withZeros(text).match(MASKED)).find(Boolean)
    const bank = nameOrNull(texts.find((text) => !MASKED.test(withZeros(text)))) ?? nameOrNull(masked?.[1])
    return { bank, account: masked?.[2] ?? null }
  }

  const payer = lines.map((line) => line.text.match(PAYER_BANK[direction ?? 'paid'])?.[1]).find(Boolean)
  for (const line of lines) {
    const [, name, digits] = withZeros(line.text).match(BANK_AND_DIGITS) ?? []
    const isBank = name && (/\bbank\b/i.test(name) || name.toLowerCase() === payer?.toLowerCase())
    if (isBank) return { bank: name, account: digits }
  }
  return { bank: nameOrNull(payer), account: null }
}
