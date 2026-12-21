import type { ReviewSpend } from '@/types/review-spend'
import { formatClock } from '@/utils/date/format-clock'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { senderName } from '@/utils/message-format/sender-name'
import { bankFromSender } from './bank-from-sender'
import { readAccount } from './read-account'

/** When a spend was, and from which account: "Yesterday · 8:02 PM · HDFC XX4412". */
export function spendDetail({ date, sender, message }: ReviewSpend, now: Date): string {
  const account = [bankFromSender(sender) ?? senderName(sender), readAccount(message)].filter(Boolean).join(' ')
  return [formatExpenseDay(date, now, false), formatClock(date), account].join(' · ')
}
