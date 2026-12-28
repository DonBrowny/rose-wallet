import type { ReviewSpend, SameExpenseQuestion } from '@/types/review-spend'
import type { ComparedSide } from '@/ui/molecules/duplicate-sides/duplicate-sides'
import { formatClock } from '@/utils/date/format-clock'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { spendMerchant } from './same-expense-line'

const money = (amount: number) => formatCurrency(amount, !Number.isInteger(amount))
const day = (date: Date) => formatDayMonthYear(date, false)
const dayAndTime = (date: Date) => `${day(date)}, ${formatClock(date)}`

interface ComparedSpends {
  /** Its date is null when it could not be read. */
  spend: Pick<ReviewSpend, 'merchant' | 'amount'> & { date: Date | null }
  recorded: SameExpenseQuestion['recorded']
}

/** A new spend and the recorded one it may be, side by side. `title` says where the new one is from: "This SMS". */
export function comparedSides(title: string, { spend, recorded }: ComparedSpends): [ComparedSide, ComparedSide] {
  return [
    {
      title,
      merchant: spendMerchant(spend.merchant),
      amount: money(spend.amount),
      date: spend.date ? dayAndTime(spend.date) : 'No date',
    },
    {
      title: recorded.isDeleted ? 'Deleted in Rose' : 'In Rose',
      merchant: recorded.merchant,
      amount: money(recorded.amount),
      // Two equal payments on one day differ only by their time. A typed expense and a statement row do not tell it.
      date:
        recorded.source === 'sms' || recorded.source === 'screenshot' ? dayAndTime(recorded.date) : day(recorded.date),
      source: recorded.source,
    },
  ]
}
