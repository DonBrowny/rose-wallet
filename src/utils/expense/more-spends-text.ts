import type { MoreSpendsOffer } from '@/types/review-spend'
import { formatCurrency } from '@/utils/formatter/format-currency'

const money = (amount: number) => formatCurrency(amount, !Number.isInteger(amount))

export function formatCount(count: number): string {
  return count.toLocaleString('en-IN')
}

/** "9 more from Swiggy", or "3 more of ₹799 from Amazon Pay" when it is about one amount only. */
export function moreSpendsTitle({ count, amount, merchant }: MoreSpendsOffer): string {
  return `${formatCount(count)} more ${amount === undefined ? '' : `of ${money(amount)} `}from ${merchant}`
}

/** "₹3,870 in total · Food": what adding them does. */
export function moreSpendsSummary({ total, category }: MoreSpendsOffer): string {
  return `${money(total)} in total · ${category.name}`
}
