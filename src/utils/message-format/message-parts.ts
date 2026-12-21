import type { FormatMessage } from '@/types/message-format'
import { tagMessage, type MessagePart } from '@/ui/atoms/message-token/message-token.styles'
import { amountToPattern } from '@/utils/pattern/amount-to-pattern'

/** A message with the amount and the merchant that its format reads from it tagged. */
export function messageParts({
  body,
  amount,
  merchant,
}: Pick<FormatMessage, 'body' | 'amount' | 'merchant'>): MessagePart[] {
  const amountText = amount === undefined ? undefined : amountToPattern(amount)?.exec(body)?.[0]
  return tagMessage(body, { amount: amountText, merchant })
}
