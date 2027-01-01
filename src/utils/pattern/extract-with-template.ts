import { diffArrays } from 'diff'
import { isBalanceOrLimitAt } from './never-the-amount'
import { parseAmount } from './parse-amount'
import { AMT_PLACEHOLDER, isPlaceholderToken, MERCHANT_PLACEHOLDER } from './placeholders'

export interface PatternExtraction {
  amount?: number
  merchantRaw?: string
}

/** Where a value stands in a message: from `start`, up to `end`. */
export interface ValueSpan {
  start: number
  end: number
}

export interface TemplateReading {
  values: PatternExtraction
  amountAt?: ValueSpan
  merchantAt?: ValueSpan
}

function sameToken(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase()
}

const MERIDIEM = /^[ap]\.?m\.?$/i
const MONTH =
  /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?$/i

function hasDigit(token: string | undefined): boolean {
  return /\d/.test(token ?? '')
}

/**
 * Volatile tokens (dates, times, refs, balances, masked accounts) may differ freely
 * between messages of the same template: every token with a digit, AM / PM, and a
 * month name next to a number ("05 May", "May 05,"). A month name elsewhere stays a
 * word, so "you may call" is not volatile. Other word tokens are structural and must
 * match — "debited" drifting to "credited" is a different message, not the same template.
 */
export function isVolatileAt(tokens: readonly string[], index: number): boolean {
  const token = tokens[index]
  if (hasDigit(token)) return true
  const word = token.replace(/^[([{]+|[)\]},;:!?]+$/g, '')
  if (MERIDIEM.test(word)) return true
  return MONTH.test(word) && (hasDigit(tokens[index - 1]) || hasDigit(tokens[index + 1]))
}

/** A token that replaces a volatile one may also be a currency or a sign: "Rs 3,750" for "Rs.3,750", "29 / 05" for "29/05". */
function isVolatileReplacementAt(tokens: readonly string[], index: number): boolean {
  return isVolatileAt(tokens, index) || /^(?:rs\.?|inr|₹|\P{L}+)$/iu.test(tokens[index])
}

/** The span without the punctuation the template has around the placeholder, and without spaces at its end. */
function stripAffixes(smsBody: string, span: ValueSpan, templateToken: string, placeholder: string): ValueSpan {
  const [prefix, suffix] = templateToken.split(placeholder)
  const captured = smsBody.slice(span.start, span.end).toLowerCase()
  const start = prefix && captured.startsWith(prefix.toLowerCase()) ? span.start + prefix.length : span.start
  const cut = suffix && captured.endsWith(suffix.toLowerCase()) ? Math.max(start, span.end - suffix.length) : span.end
  return { start, end: start + smsBody.slice(start, cut).trimEnd().length }
}

/**
 * Align an extraction template (SMS body with <AMT>/<MERCHANT> placeholders)
 * against a message token-by-token and read the placeholder values from the
 * aligned gaps. Returns null when the message doesn't share the template's
 * structure: any word-token mismatch, an ambiguous placeholder alignment, or
 * a placeholder that yields no valid value rejects the whole message — a
 * matched pattern must never produce a garbage amount or merchant. A template
 * whose amount stands right behind a balance or a limit ("Avbl Limit: INR
 * <AMT>") reads nothing, whatever the format's status (#268).
 */
export function extractWithTemplate(template: string, smsBody: string): PatternExtraction | null {
  return readWithTemplate(template, smsBody)?.values ?? null
}

/** As extractWithTemplate, with where in the message each value stands. */
export function readWithTemplate(template: string, smsBody: string): TemplateReading | null {
  if (!template.trim() || !smsBody.trim()) return null

  const templateTokens = template.trim().split(/\s+/)
  const smsWords = [...smsBody.matchAll(/\S+/g)]
  const smsTokens = smsWords.map(([word]) => word)
  const hunks = diffArrays(templateTokens, smsTokens, { comparator: sameToken })

  let amountAt: ValueSpan | undefined
  let merchantAt: ValueSpan | undefined
  let pairedAdd = false
  // Where each hunk starts, so a token's neighbours can be read
  let templateAt = 0
  let smsAt = 0

  for (let i = 0; i < hunks.length; i += 1) {
    const hunk = hunks[i]
    const templateStart = templateAt
    const smsStart = smsAt
    if (!hunk.added) templateAt += hunk.value.length
    if (!hunk.removed) smsAt += hunk.value.length

    if (hunk.added) {
      // Insertions the template knows nothing about: tolerable only when
      // volatile — a new word changes the message's meaning.
      if (!pairedAdd && hunk.value.some((_, k) => !isVolatileAt(smsTokens, smsStart + k))) return null
      pairedAdd = false
      continue
    }
    if (!hunk.removed) continue

    const added = hunks[i + 1]?.added ? hunks[i + 1] : undefined
    pairedAdd = added !== undefined

    const placeholderTokens = hunk.value.filter(isPlaceholderToken)
    if (placeholderTokens.length === 0) {
      if (hunk.value.some((_, k) => !isVolatileAt(templateTokens, templateStart + k))) return null
      // New words can stand next to a date that changed: "on 19-Aug-26 has been reversed".
      if (added?.value.some((_, k) => !isVolatileReplacementAt(smsTokens, smsStart + k))) return null
      continue
    }

    // A placeholder aligns reliably only when it is the sole token in its gap;
    // fused with a drifted neighbor there is no way to place the boundary.
    if (hunk.value.length > 1) return null
    const token = hunk.value[0]
    if (token.includes(AMT_PLACEHOLDER) && token.includes(MERCHANT_PLACEHOLDER)) return null

    const placeholder = token.includes(AMT_PLACEHOLDER) ? AMT_PLACEHOLDER : MERCHANT_PLACEHOLDER
    if (!added) continue
    const first = smsWords[smsStart]
    const last = smsWords[smsStart + added.value.length - 1]
    const span = stripAffixes(smsBody, { start: first.index, end: last.index + last[0].length }, token, placeholder)
    if (placeholder === AMT_PLACEHOLDER) amountAt = span
    else merchantAt = span
  }

  const textAt = (span?: ValueSpan) => (span ? smsBody.slice(span.start, span.end).replace(/\s+/g, ' ').trim() : '')
  const values: PatternExtraction = {}

  if (template.includes(AMT_PLACEHOLDER)) {
    const amount = parseAmount(textAt(amountAt))
    if (amount === null) return null
    if (amountAt && isBalanceOrLimitAt(smsBody, amountAt.start)) return null
    values.amount = amount
  }

  if (template.includes(MERCHANT_PLACEHOLDER)) {
    const merchant = textAt(merchantAt)
    if (!merchant) return null
    values.merchantRaw = merchant
  }

  return { values, amountAt, merchantAt }
}
