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
  /**
   * How many words at the ends of the merchant are changing words that a separator ends: the "10:30;" of "10:30; ASHA",
   * where the message has a time that the template hasn't. 0 without a merchant. Choosing a format prefers one that
   * takes none in (#276).
   */
  strayWords: number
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

/** The span without the punctuation the template has around the amount, and without spaces at its end. */
function stripAffixes(smsBody: string, span: ValueSpan, templateToken: string, placeholder: string): ValueSpan {
  const [prefix, suffix] = templateToken.split(placeholder)
  const captured = smsBody.slice(span.start, span.end).toLowerCase()
  const start = prefix && captured.startsWith(prefix.toLowerCase()) ? span.start + prefix.length : span.start
  const cut = suffix && captured.endsWith(suffix.toLowerCase()) ? Math.max(start, span.end - suffix.length) : span.end
  return { start, end: start + smsBody.slice(start, cut).trimEnd().length }
}

const ALNUM = '[\\p{L}\\p{N}]'
/** Letters and digits, with a point or a comma between two digits: "Rs", ".", "1,000.00". Else a run of punctuation. */
const PIECE = new RegExp(`(?:${ALNUM}|(?<=\\d)[.,](?=\\d))+|[^\\p{L}\\p{N}]+`, 'gu')

function piecesOf(text: string): string[] {
  return text.match(PIECE) ?? []
}

function isWordPiece(piece: string): boolean {
  return new RegExp(`^${ALNUM}`, 'u').test(piece)
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
}

/**
 * What of a changing word has to stay from one message to the next: its punctuation and its words. A piece with a digit
 * stands for any piece with a digit, a month for any month, AM for PM.
 */
function shapeOf(token: string): string {
  const bare = token.replace(/^[([{]+|[)\]},;:!?]+$/g, '')
  if (MERIDIEM.test(bare)) return token.replace(bare, '<meridiem>')
  // A number alone keeps its length: a reference of 12 digits is no "24" that follows the merchant's name.
  if (/^\d+$/.test(bare)) return token.replace(bare, `<${bare.length} digits>`)
  return piecesOf(token)
    .map((piece) => {
      if (!isWordPiece(piece)) return piece
      if (hasDigit(piece)) return '<digits>'
      return MONTH.test(piece) ? '<month>' : piece.toLowerCase()
    })
    .join('\u0000')
}

/** A changing word of the template and one of the message stand for each other: both change, in the same shape. */
function pairsWith(templateTokens: readonly string[], t: number, smsTokens: readonly string[], s: number): boolean {
  if (!isVolatileAt(templateTokens, t) || !isVolatileAt(smsTokens, s)) return false
  return shapeOf(templateTokens[t]) === shapeOf(smsTokens[s])
}

/** A glued piece with a digit: its letters stay, each run of digits may be any ("P2A" is never "P2M"). */
function gluedCode(piece: string): string {
  return piece
    .split(/(\d(?:[.,]?\d)*)/)
    .map((part) => (hasDigit(part) ? '\\d(?:[.,]?\\d)*' : escapeRegExp(part)))
    .join('')
}

/** The text glued to the merchant, as a pattern: its words and punctuation as they are, a glued code as gluedCode(). */
function gluePattern(affix: string): string {
  const pattern = piecesOf(affix)
    .map((piece) => (isWordPiece(piece) && hasDigit(piece) ? gluedCode(piece) : escapeRegExp(piece)))
    .join('')
  // Glue that is only punctuation may be missing, as a full stop after the name.
  return /[\p{L}\p{N}]/u.test(affix) ? `(${pattern})` : `((?:${pattern})?)`
}

/**
 * The span of the merchant, without the text the template has glued to it in the same word ("UPI/P2A/<number>/",
 * "/BANK/UPI", "Info"), and without spaces at its end. Null when glued letters or digits don't fit.
 */
function stripGlue(smsBody: string, span: ValueSpan, templateToken: string): ValueSpan | null {
  const [prefix, suffix] = templateToken.split(MERCHANT_PLACEHOLDER)
  const glued = new RegExp(`^${gluePattern(prefix)}([\\s\\S]*?)${gluePattern(suffix)}$`, 'iu')
  const match = glued.exec(smsBody.slice(span.start, span.end))
  if (!match) return null
  const start = span.start + match[1].length
  return { start, end: start + match[2].trimEnd().length }
}

/**
 * Align an extraction template (SMS body with <AMT>/<MERCHANT> placeholders)
 * against a message token-by-token and read the placeholder values from the
 * aligned gaps. Returns null when the message doesn't share the template's
 * structure: any word-token mismatch, an ambiguous placeholder alignment, or
 * a placeholder that yields no valid value rejects the whole message — a
 * matched pattern must never produce a garbage amount or merchant. The amount
 * stands alone in its gap. The merchant may share its gap with changing words
 * (a date, a reference) that pair one for one, in the same shape, and may have
 * text glued to it whose words stay and whose numbers change (#275). A template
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

    // A placeholder aligns reliably only when it is the sole placeholder in its gap.
    if (placeholderTokens.length > 1) return null
    const at = hunk.value.findIndex(isPlaceholderToken)
    const token = hunk.value[at]
    if (token.includes(AMT_PLACEHOLDER) && token.includes(MERCHANT_PLACEHOLDER)) return null
    const placeholder = token.includes(AMT_PLACEHOLDER) ? AMT_PLACEHOLDER : MERCHANT_PLACEHOLDER
    // The amount stays alone in its gap: fused with a drifted neighbour there is no way to place its boundary.
    if (placeholder === AMT_PLACEHOLDER && hunk.value.length > 1) return null
    if (!added) {
      if (hunk.value.length > 1) return null
      continue
    }

    // Beside the merchant a changing word may stand (a date, a reference): each of the template's pairs with one of
    // the message, counted from its own end of the gap, and the merchant is the rest (#275).
    const before = at
    const after = hunk.value.length - at - 1
    const words = added.value.length
    if (before + after >= words) return null
    for (let k = 0; k < before; k += 1) {
      if (!pairsWith(templateTokens, templateStart + k, smsTokens, smsStart + k)) return null
    }
    for (let k = 1; k <= after; k += 1) {
      if (!pairsWith(templateTokens, templateStart + hunk.value.length - k, smsTokens, smsStart + words - k))
        return null
    }

    const first = smsWords[smsStart + before]
    const last = smsWords[smsStart + words - after - 1]
    const whole = { start: first.index, end: last.index + last[0].length }
    if (placeholder === AMT_PLACEHOLDER) {
      amountAt = stripAffixes(smsBody, whole, token, placeholder)
      continue
    }
    const span = stripGlue(smsBody, whole, token)
    if (!span) return null
    merchantAt = span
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

  return { values, amountAt, merchantAt, strayWords: strayWordsIn(values.merchantRaw) }
}

/** A changing word with a separator at its end (`10:30;`, `12-Jun-26,`): it stands before a name, never in one. */
function isStrayWord(words: readonly string[], index: number): boolean {
  return /[;,|]$/.test(words[index]) && isVolatileAt(words, index)
}

/** The stray words at the ends of a merchant (TemplateReading.strayWords). */
function strayWordsIn(merchant: string | undefined): number {
  const words = merchant?.split(' ') ?? []
  let stray = 0
  for (let at = 0; at < words.length - 1 && isStrayWord(words, at); at += 1) stray += 1
  for (let at = words.length - 1; at > stray && isStrayWord(words, at); at -= 1) stray += 1
  return stray
}
