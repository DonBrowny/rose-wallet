import type { ImageLine, ImageWord } from '@/types/read-image'
import { isDoubtful, lineBelow, withZeros } from './receipt-text'

export interface FoundDate {
  date: Date
  isCertain: boolean
  /** The lines that hold it and nothing else. Empty when it is in a sentence. */
  lines: ImageLine[]
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = `(${MONTHS.join('|')})[a-z]*\\.?`
/** Not the hour of "14 Nov, 16:05". */
const YEAR = '(?:,?\\s*(\\d{4}|\\d{2})(?![\\d:]))?'

const DAY_FIRST = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}${YEAR}`, 'i')
/** Not "Nov 26" in "?th Nov 26", whose day was not read. */
const MONTH_FIRST = new RegExp(
  `(?<!(?:\\d|st|nd|rd|th)\\s)\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)${YEAR}`,
  'i'
)
const IN_NUMBERS = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/

const TIME = /\b(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([ap])\.?m\b\.?)?/i

/** The time or a part of it, which goes to the next line when the column is narrow. */
const REST = /^[\s,]*(?:\d{1,2}:\d{2}\s*)?(?:[ap]\.?m\.?)?$/i

const NOON = 12
/** UPI began in 2016. */
const FIRST_YEAR = 2016

interface Day {
  day: number
  month: number
  year: number | null
  /** What was read as the day. */
  text: string
}

function dayIn(text: string): Day | null {
  const fullYear = (year?: string) => (year ? Number(year.length === 2 ? `20${year}` : year) : null)
  const dayFirst = text.match(DAY_FIRST)
  if (dayFirst) {
    const [all, day, month, year] = dayFirst
    return { day: Number(day), month: MONTHS.indexOf(month.toLowerCase()), year: fullYear(year), text: all }
  }
  const monthFirst = text.match(MONTH_FIRST)
  if (monthFirst) {
    const [all, month, day, year] = monthFirst
    return { day: Number(day), month: MONTHS.indexOf(month.toLowerCase()), year: fullYear(year), text: all }
  }
  const numbers = text.match(IN_NUMBERS)
  if (!numbers) return null
  return { day: Number(numbers[1]), month: Number(numbers[2]) - 1, year: fullYear(numbers[3]), text: numbers[0] }
}

interface Time {
  hour: number
  minute: number
  isCertain: boolean
}

function timeIn(text: string): Time | null {
  const match = text.match(TIME)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  const half = match[3]?.toLowerCase()
  if (minute > 59 || hour > 23 || (half && (hour < 1 || hour > 12))) return null
  if (!half) return { hour, minute, isCertain: hour > 12 || hour === 0 }
  return { hour: (hour % 12) + (half === 'p' ? 12 : 0), minute, isCertain: true }
}

/** The instant, or null for a day that is in no calendar. */
function instant(year: number, { day, month }: Day, time: Time | null): Date | null {
  const date = new Date(year, month, day, time?.hour ?? NOON, time?.minute ?? 0)
  return date.getMonth() === month && date.getDate() === day ? date : null
}

/** Without a year, the nearest one in the past. A 29 February can be some years ago. */
function nearestInThePast(day: Day, time: Time | null, now: Date): Date | null {
  for (let back = 0; back <= 8; back++) {
    const date = instant(now.getFullYear() - back, day, time)
    if (date && date <= now) return date
  }
  return null
}

/**
 * Whether a character is in doubt that the date depends on: a digit, the letters that part one month from another
 * ("Jan" and "Jun", but not the v of "Nov"), or the first letter of am and pm. Not the "th" of a day.
 */
function isInDoubt({ text, characters }: ImageWord): boolean {
  if (/^[ap]\.?m/i.test(text)) return characters.length > 0 && isDoubtful(characters[0])
  if (/\d/.test(text)) return characters.some((character) => /\d/.test(character.text) && isDoubtful(character))
  const month = text.slice(0, 3).toLowerCase()
  if (!MONTHS.includes(month)) return false
  const isSure = (at: number) => !characters[at] || !isDoubtful(characters[at])
  return MONTHS.some(
    (other) => other !== month && [...other].every((letter, at) => letter === month[at] || !isSure(at))
  )
}

function dateAt(line: ImageLine, lines: readonly ImageLine[], now: Date) {
  const own = withZeros(line.text)
  if (!dayIn(own)) return null

  const parts = [line]
  let text = own
  // "9th Nov 26, 06:40" with "pm" under it, or the whole time.
  for (let next = lineBelow(line, lines); next && REST.test(withZeros(next.text)); next = lineBelow(next, lines)) {
    parts.push(next)
    text += ` ${withZeros(next.text)}`
  }
  const day = dayIn(text)!
  const timeText = text.replace(day.text, ' ')
  const time = timeIn(timeText)
  const date = day.year === null ? nearestInThePast(day, time, now) : instant(day.year, day, time)
  if (!date) return null
  const isAnyInDoubt = parts.some((part) => part.words.some(isInDoubt))
  return {
    date,
    parts,
    isCertain: time !== null && time.isCertain && date <= now && date.getFullYear() >= FIRST_YEAR && !isAnyInDoubt,
    // A line with nothing else, and not a sentence that names a day.
    isAlone: /^[\s,•·|-]*(?:(?:on|at)\b[\s,]*)*$/i.test(timeText.replace(TIME, ' ')),
  }
}

/** The day and the time of the payment. A later one than `now` is not certain, nor one before UPI,
 * nor one of two different ones. */
export function findDate(lines: readonly ImageLine[], now: Date): FoundDate | null {
  const every = lines.flatMap((line) => dateAt(line, lines, now) ?? [])
  const alone = every.filter((found) => found.isAlone)
  const found = alone.length > 0 ? alone : every
  if (found.length === 0) return null
  const [{ date, isCertain }] = found
  const isOnlyOne = found.every((other) => other.date.getTime() === date.getTime())
  return { date, isCertain: isCertain && isOnlyOne && alone.length > 0, lines: alone.flatMap((each) => each.parts) }
}
