import type { ImageLine, ImageWord } from '@/types/read-image'
import { extractReferenceNumber } from '@/utils/transaction-identity/extract-reference-number'
import { normalizeReferenceNumber } from '@/utils/transaction-identity/normalize-reference-number'
import { isDoubtful, valuesAt, withZeros } from './receipt-text'

/** "UPI reference number" in Google Pay, "Transaction ID" in BHIM. Not "Google transaction ID", which no bank knows. */
const LABEL =
  /^(?:upi (?:reference|ref|transaction|txn)\b\.?(?:\s*(?:number|no|id)\b\.?)?|transaction id|utr\b(?:\s*(?:number|no)\b\.?)?|rrn\b)[:\s]*/i

/** A wrong reference is worse than none. A zero is often read as the letter O, and with little confidence. */
function isRead({ characters }: ImageWord): boolean {
  return characters.every((character) => /[0Oo]/.test(character.text) || !isDoubtful(character))
}

/** The UPI reference: the form in which an SMS and a statement row of the same payment have it. */
export function findReference(lines: readonly ImageLine[]): string | null {
  const values = valuesAt(LABEL, lines)
  const words = values.flatMap((value) => value.words).filter((word) => /^\d{12}$/.test(withZeros(word.text)))
  if (words.length > 0) {
    const found = new Set(words.map((word) => (isRead(word) ? withZeros(word.text) : null)))
    return found.size === 1 ? (normalizeReferenceNumber([...found][0]) ?? null) : null
  }
  const inText = new Set(lines.flatMap((line) => extractReferenceNumber(line.text) ?? []))
  return inText.size === 1 ? [...inText][0] : null
}
