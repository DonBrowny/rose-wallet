import type { ScreenshotApp } from '@/db/schema'

/**
 * How wide an app draws its large amount, for the height of a digit: each character with the room up to the next one.
 * Measured on the pixels of two real receipts of each app, and on their smaller digits for the ones that no large amount
 * had. The boxes of the reader are within three pixels of the ink there.
 */
export interface AmountShape {
  /** The rupee sign, which is always drawn. */
  sign: number
  /** 0 to 9. */
  digits: readonly number[]
  /** A comma or a point. */
  mark: number
  /** The room after a character, which the last one does not have. */
  gap: number
  /** The height of an amount with a comma, which reaches below the digits. */
  withComma: number
}

const SHAPES: Record<Exclude<ScreenshotApp, 'unknown'>, AmountShape> = {
  gpay: {
    sign: 0.53,
    digits: [0.865, 0.52, 0.71, 0.74, 0.8, 0.74, 0.77, 0.69, 0.755, 0.77],
    mark: 0.28,
    gap: 0.11,
    withComma: 1.117,
  },
  bhim: {
    sign: 0.74,
    digits: [0.88, 0.535, 0.8, 0.7, 0.85, 0.755, 0.78, 0.71, 0.8, 0.77],
    mark: 0.285,
    gap: 0.12,
    // No real one had a comma: as in Google Pay.
    withComma: 1.117,
  },
}

export function amountShapeOf(app: ScreenshotApp): AmountShape | null {
  return app === 'unknown' ? null : SHAPES[app]
}

/** The width of "₹1,250", in heights of a digit. The text is without its sign. */
export function widthOfAmount(text: string, { sign, digits, mark, gap }: AmountShape): number {
  return [...text].reduce((sum, character) => sum + (digits[Number(character)] ?? mark), sign) - gap
}
