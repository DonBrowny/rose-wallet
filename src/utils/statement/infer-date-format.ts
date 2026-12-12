import { DATE_TEXT_RE, isDateShapedCell } from './is-date-shaped-cell'
import { parseDateText } from './parse-date-text'
import type { StatementCell } from './types'

/** Format for a date column whose cells are real dates: the parser never reads it, the validator needs one. */
export const NATIVE_DATE_FORMAT = 'dd/MM/yyyy'

export type DateFormatInference =
  | { kind: 'format'; format: string }
  /** No day above 12 decides the order. Day-first is listed first: it is what Indian banks use. */
  | { kind: 'ambiguous'; formats: [string, string] }
  /** The cells are Dates or Excel serials, which parse without a format. */
  | { kind: 'native'; format: string }
  /**
   * no-dates: no sample looks like a date. mixed-formats: separators or year positions differ.
   * invalid-dates: no single format reads every sample (e.g. both 13/04 and 04/13, or 31/02).
   */
  | { kind: 'unknown'; reason: 'no-dates' | 'mixed-formats' | 'invalid-dates' }

interface DateParts {
  text: string
  first: string
  separator: string
  second: string
  third: string
}

/** dd when every sample part has two digits, d otherwise (d reads one or two digits). */
function token(letter: 'd' | 'M', parts: string[]): string {
  return parts.every((part) => part.length === 2) ? letter + letter : letter
}

function yearToken(parts: string[]): string {
  return parts[0].length === 4 ? 'yyyy' : 'yy'
}

function candidateFormats(samples: DateParts[]): string[] | null {
  const separator = samples[0].separator
  if (samples.some((sample) => sample.separator !== separator)) return null

  const firsts = samples.map((sample) => sample.first)
  const seconds = samples.map((sample) => sample.second)
  const thirds = samples.map((sample) => sample.third)
  const join = (...tokens: string[]) => tokens.join(separator)

  const yearFirst = firsts.every((part) => part.length === 4)
  if (yearFirst) {
    return [
      join('yyyy', token('M', seconds), token('d', thirds)),
      join('yyyy', token('d', seconds), token('M', thirds)),
    ]
  }
  if (firsts.some((part) => part.length > 2)) return null
  if (thirds.some((part) => part.length !== thirds[0].length)) return null
  return [
    join(token('d', firsts), token('M', seconds), yearToken(thirds)),
    join(token('M', firsts), token('d', seconds), yearToken(thirds)),
  ]
}

/**
 * Propose a format for a date column from its cell values. Blank and non-date cells
 * (separators, "Total") are ignored, so the whole column below the header can be passed.
 */
export function inferDateFormat(values: StatementCell[]): DateFormatInference {
  const samples: DateParts[] = []
  let hasNativeDates = false
  for (const value of values) {
    if (typeof value !== 'string') {
      if (isDateShapedCell(value)) hasNativeDates = true
      continue
    }
    const text = value.trim()
    const match = DATE_TEXT_RE.exec(text)
    if (match) samples.push({ text, first: match[1], separator: match[2], second: match[3], third: match[4] })
  }

  if (samples.length === 0) {
    return hasNativeDates ? { kind: 'native', format: NATIVE_DATE_FORMAT } : { kind: 'unknown', reason: 'no-dates' }
  }

  const formats = candidateFormats(samples)
  if (!formats) return { kind: 'unknown', reason: 'mixed-formats' }

  const readable = formats.filter((format) => samples.every((sample) => parseDateText(sample.text, format) !== null))
  if (readable.length === 0) return { kind: 'unknown', reason: 'invalid-dates' }
  // ISO order wins outright: yyyy-dd-MM is only proposed when yyyy-MM-dd cannot read the samples
  if (readable.length === 1 || readable[0].startsWith('yyyy')) return { kind: 'format', format: readable[0] }
  return { kind: 'ambiguous', formats: [readable[0], readable[1]] }
}
