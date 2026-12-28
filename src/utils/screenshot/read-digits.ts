import type { ScreenshotApp } from '@/db/schema'
import type { ImageCharacter, ImageLine } from '@/types/read-image'
import { amountShapeOf, widthOfAmount, type AmountShape } from './amount-shape'
import { isDoubtful } from './receipt-text'

/** An amount as it was read, and whether it can be nothing else. */
export interface ReadAmount {
  value: number
  isCertain: boolean
  hasPaise: boolean
}

/** A first digit with the sign in its box is far wider than the others. */
const TOO_WIDE = 1.5
/** And at least this much of its height, where a digit alone is at most 0.75. */
const TOO_WIDE_FOR_HEIGHT = 0.85

/**
 * In heights of a digit: how far the box of an amount may be from the width that its characters have in that app. The
 * narrowest thing that can be missing is a point, with 0.28. What is as wide as something else is not seen: a digit read
 * as another one, or a sign read as a digit that has the first one in it. There the reader's confidence is the only guard.
 */
const OFF_ITS_WIDTH = 0.12
/** The boxes of the characters of one line are as high as each other, but for this part of it. */
const UNEVEN = 0.03
/**
 * ₹1,117.00 can lose a digit together with its comma. The comma still makes the box higher, and "117.00" then has nearly
 * the width it should have. No width tells the two apart.
 */
const MAY_LACK_COMMA = /^\d{3}\./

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

/**
 * Whether the box is as wide as these characters with a sign before them, neither more nor less. With more, a digit or
 * the point was left out: ₹117 as "17", ₹5.50 as "550". With less, there is one too many: the sign was read as a digit.
 */
function fillsItsBox(text: string, line: ImageLine, glyphs: readonly Glyph[], shape: AmountShape): boolean {
  if (MAY_LACK_COMMA.test(text)) return false
  // Not the height of the line: the reader sometimes takes it for a little tilted, and then its box is higher.
  const heights = glyphs.map(({ box }) => box?.height ?? 0).sort((a, b) => a - b)
  const drawn = heights[Math.floor(heights.length / 2)]
  if (heights[heights.length - 1] - heights[0] > UNEVEN * drawn) return false
  const height = drawn / (text.includes(',') ? shape.withComma : 1)
  return Math.abs(line.box.width / height - widthOfAmount(text, shape)) <= OFF_ITS_WIDTH
}

/**
 * The amount in a line that holds nothing else, or null when it is not one.
 *
 * The model has no rupee sign. It leaves the sign out, and then the first digit's box is far too wide; or it reads the
 * sign as a digit, and then that digit has the width of one and a very low confidence. The sign is always there, so one
 * of the two has to be seen, or the amount is not certain. With the sign read as a digit it never is: the value is then
 * what comes after that digit, for the user to check.
 *
 * What backs that up is the width of the whole amount, which the reader gives to a few pixels: it has to be that of the
 * characters that were read, in the digits of the app (`amount-shape.ts`). An app without known digits is never certain.
 */
export function readDigits(line: ImageLine, app: ScreenshotApp): ReadAmount | null {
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

  const shape = amountShapeOf(app)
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
    shape !== null &&
    fillsItsBox(asRead, line, glyphs, shape)
  return { value, isCertain, hasPaise: /\.\d{2}$/.test(taken) }
}
