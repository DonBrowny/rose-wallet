import { formatCurrency } from './format-currency'

/** "480", "1,20,000", "45.50": the amount without the rupee sign, for a large amount that draws it apart. */
export function formatAmount(amount: number): string {
  return formatCurrency(amount, !Number.isInteger(amount)).replace('₹', '')
}
