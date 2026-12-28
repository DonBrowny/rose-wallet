import type { ImageCharacter, ImageLine } from '@/types/read-image'
import { isDoubtful } from './receipt-text'

/** An amount as it was read, and whether it can be nothing else. */
export interface ReadAmount {
  value: number
  isCertain: boolean
  hasPaise: boolean
}

/** A first digit with the sign in its box is 1.7 to 7 times as wide as the others. */
const TOO_WIDE = 1.5
/** And at least this much of its height, where a digit alone is at most 0.75. */
const TOO_WIDE_FOR_HEIGHT = 0.85

/** How wide a digit is, for its height. */
const DIGIT_WIDTH = 0.75
/** And a 1. */
const ONE_WIDTH = 0.55
/** How wide a comma or a point is, for its height. */
const MARK_WIDTH = 0.35
/** A comma reaches below the digits, and makes the box of the line higher. */
const COMMA_HEIGHT = 1.15
/** In digits. Beside the ones that were read there is room for the sign, at most 1.1 wide, and not for a 1 as well. */
const MOST_ROOM = 1.2

/** Above ₹10,00,000 no UPI payment goes. Two digits more: one of them may be the sign. */
const MOST_DIGITS = 9

/** As both apps write one: 45 · 1,250 · 1,25,000.50. */
const WELL_WRITTEN = /^(0|[1-9]\d{0,2}|[1-9]\d?(,\d{2})*,\d{3})(\.\d{2})?$/

const RUPEES = /^(₹|rs\.?|inr)/i
/** One character that is no digit where the sign should be. */
const STRAY = /^[^\d₹.,]/

type Glyph = Partial<ImageCharacter> & { text: string }

function valueOf(text: string): number {
  // Without a point, a last group of two is the paise. With three behind it, a point is a comma that was read wrong.
  const [, whole, paise] = text.match(/^(.*?)(?:[.,](\d{1,2}))?$/)!
  return Number(`${whole.replace(/[.,]/g, '') || '0'}.${paise ?? '0'}`)
}

/** Whether the first digit has the sign in its box: null when the others do not tell how wide a digit is. */
function isFirstTooWide([first, ...others]: readonly Glyph[]): boolean | null {
  // A 1 is narrow by itself.
  const widths = others.filter(({ text, box }) => box && /[02-9]/.test(text)).map(({ box }) => box!.width)
  if (!first.box || widths.length === 0) return null
  return first.box.width >= TOO_WIDE * Math.max(...widths) && first.box.width >= TOO_WIDE_FOR_HEIGHT * first.box.height
}

/** Whether the amount is so wide that a digit was left out with the sign. */
function hasRoomForMore(glyphs: readonly Glyph[], { box }: ImageLine): boolean {
  const count = (kind: RegExp) => glyphs.filter(({ text }) => kind.test(text)).length
  const height = box.height / (count(/,/) > 0 ? COMMA_HEIGHT : 1)
  const taken = count(/[02-9]/) * DIGIT_WIDTH + count(/1/) * ONE_WIDTH + count(/[.,]/) * MARK_WIDTH
  return box.width / height - taken > MOST_ROOM * DIGIT_WIDTH
}

/**
 * The amount in a line that holds nothing else, or null when it is not one.
 *
 * The model has no rupee sign. It leaves the sign out, and then the first digit's box is far too wide; or it reads the
 * sign as a digit, and then that digit has the width of one and a very low confidence. The sign is always there, so one
 * of the two has to be seen, or the amount is not certain. With the sign read as a digit it never is: the value is then
 * what comes after that digit, for the user to check.
 */
export function readDigits(line: ImageLine): ReadAmount | null {
  const text = line.words
    .map((word) => word.text)
    .join('')
    .replace(/\/-$/, '')
  if (!/\d/.test(text)) return null
  const every: Glyph[] = line.words.flatMap(({ text: word, characters }) =>
    characters.length > 0 ? characters : [...word].map((character) => ({ text: character }))
  )
  const sign = text.match(RUPEES)?.[0] ?? ''
  const stray = sign ? '' : (text.match(STRAY)?.[0] ?? '')
  const glyphs = every.slice([...(sign || stray)].length, [...text].length)
  const written = glyphs.map((glyph) => glyph.text).join('')
  if (!/^[\dOo][\dOo.,]*$/.test(written)) return null
  const asRead = written.replace(/[Oo]/g, '0').replace(/[.,]+$/, '')
  if (asRead.replace(/\D/g, '').length > MOST_DIGITS) return null

  const isTooWide = isFirstTooWide(glyphs)
  const withoutFirst = asRead.slice(1)
  // Without the comma of the thousands ("7430.00"), or with one in the wrong place, the first digit is no digit.
  const isOnlyWellWithout = WELL_WRITTEN.test(withoutFirst) && !WELL_WRITTEN.test(asRead)
  const isSignADigit =
    !sign &&
    !stray &&
    WELL_WRITTEN.test(withoutFirst) &&
    isTooWide !== true &&
    (isDoubtful(glyphs[0]) || isOnlyWellWithout)
  const taken = isSignADigit ? withoutFirst : asRead
  const value = valueOf(taken)
  if (!(value > 0)) return null

  const isRead = every.every((glyph) => glyph.confidence !== undefined && !isDoubtful(glyph))
  const isInOnePiece =
    line.words.length === 1 || (sign !== '' && line.words[0].text === sign && line.words.length === 2)
  const isCertain =
    !isSignADigit &&
    !stray &&
    (sign !== '' || isTooWide === true) &&
    written === asRead &&
    WELL_WRITTEN.test(asRead) &&
    isRead &&
    isInOnePiece &&
    !hasRoomForMore(glyphs, line)
  return { value, isCertain, hasPaise: /\.\d{2}$/.test(taken) }
}
