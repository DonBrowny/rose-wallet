import { tagSpans, type MessagePart, type TaggedSpan } from '@/ui/atoms/message-token/message-token.styles'
import { readWithTemplate } from '@/utils/pattern/extract-with-template'

/** A message with the amount and the merchant tagged, where the format's template reads them. */
export function messageParts(body: string, template: string): MessagePart[] {
  const reading = readWithTemplate(template, body)
  const spans: TaggedSpan[] = []
  if (reading?.amountAt) spans.push({ tag: 'amount', ...reading.amountAt })
  if (reading?.merchantAt) spans.push({ tag: 'merchant', ...reading.merchantAt })
  return tagSpans(body, spans)
}
