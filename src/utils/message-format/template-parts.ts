import type { MessagePart } from '@/ui/atoms/message-token/message-token.styles'
import { isVolatileAt } from '@/utils/pattern/extract-with-template'
import { AMT_PLACEHOLDER, MERCHANT_PLACEHOLDER } from '@/utils/pattern/placeholders'

const PLACEHOLDERS = new RegExp(`(${AMT_PLACEHOLDER}|${MERCHANT_PLACEHOLDER})`)

/**
 * A format's template as the screens show it: Amount, Merchant, and "any value" for what may differ from one
 * message to the next (dates, references, balances). A template holds one message's own values there.
 */
export function templateParts(template: string): MessagePart[] {
  const parts: MessagePart[] = []
  const tokens = template.trim().split(/\s+/).filter(Boolean)

  tokens.forEach((token, index) => {
    const pieces = token.split(PLACEHOLDERS).filter(Boolean)
    const hasPlaceholder = PLACEHOLDERS.test(token)
    const isValue = !hasPlaceholder && isVolatileAt(tokens, index)
    if (isValue && parts.at(-1)?.tag === 'any') return

    if (index > 0) parts.push({ text: ' ' })
    if (isValue) {
      // "Rs.41,220.10" keeps its currency, as the screens draw it.
      const currency = /^(?:rs\.?|inr|₹)(?=\d)/i.exec(token)?.[0]
      if (currency) parts.push({ text: currency })
      parts.push({ text: 'any value', tag: 'any' })
      return
    }
    for (const piece of pieces) {
      if (piece === AMT_PLACEHOLDER) parts.push({ text: 'Amount', tag: 'amount' })
      else if (piece === MERCHANT_PLACEHOLDER) parts.push({ text: 'Merchant', tag: 'merchant' })
      else parts.push({ text: piece })
    }
  })
  return parts
}
