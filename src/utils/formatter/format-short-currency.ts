import { formatCurrency } from './format-currency'

const UNITS = [
  { value: 1_00_00_000, suffix: 'Cr' },
  { value: 1_00_000, suffix: 'L' },
  { value: 1_000, suffix: 'K' },
]

/** The number stays with its unit: this space never breaks. */
const NO_BREAK_SPACE = '\u00a0'

/**
 * The short form of an amount, for where the whole one does not fit: "₹38.42 K", "₹1.11 L", "₹1.11 Cr". Below ₹1,000 it
 * is the whole amount.
 *
 * Always two decimals, rounded towards zero: ₹99,99,999 is "₹99.99 L", never "₹1.00 Cr", and "₹1.00 Cr" says that
 * there may be a little more. TalkBack reads the whole amount, never this.
 *
 * @param withSymbol - false where the ₹ is drawn apart from the number, as on Home's gauge.
 */
export function formatShortCurrency(amount: number, withSymbol = true): string {
  // To the paisa first: a total adds up in floating point, and a true ₹2,70,00,000 can come as 26999999.999999996.
  const size = Math.round(Math.abs(amount) * 100) / 100
  const unit = UNITS.find(({ value }) => size >= value)
  if (!unit) return withSymbol ? formatCurrency(Math.round(amount)) : Math.round(amount).toLocaleString('en-IN')

  // Divided by a whole number, then rounded: (size / value) * 100 would make 114.99 of ₹1.15 Cr.
  const hundredths = Math.floor(size / (unit.value / 100))
  const digits = (hundredths / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${amount < 0 ? '-' : ''}${withSymbol ? '₹' : ''}${digits}${NO_BREAK_SPACE}${unit.suffix}`
}
