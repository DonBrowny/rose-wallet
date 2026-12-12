import { normalizeUtr } from './normalize-utr'

const NEFT_OR_RTGS = /\b(?:NEFT|RTGS)\b/i
const TOKEN = /[A-Z0-9]+/gi

/**
 * Read the NEFT / RTGS UTR from an SMS body or a statement narration. Only texts that
 * mention NEFT or RTGS are read. Returns the upper-case UTR, or undefined when there is
 * none or the text holds conflicting candidates.
 *
 * Shapes: "DEP TFR NEFT*<IFSC>*<UTR>*<NAME>" (SBI), "NEFT CR-<IFSC>-<NAME>-<NAME>-<UTR>"
 * (HDFC), "RTGS …~Txn No: <UTR>~…" (HDFC SMS).
 */
export function extractUtr(text: string | null | undefined): string | undefined {
  if (!text || !NEFT_OR_RTGS.test(text)) return undefined

  const found = new Set<string>()
  for (const [token] of text.matchAll(TOKEN)) {
    const utr = normalizeUtr(token)
    if (utr) found.add(utr)
  }

  if (found.size !== 1) return undefined
  return found.values().next().value
}
