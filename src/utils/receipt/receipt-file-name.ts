import type { ReceiptKind } from '@/types/receipt'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'

const ENDINGS: Record<ReceiptKind, string> = { photo: '.jpg', pdf: '.pdf' }

/** Android's file names have at most 255 bytes, and a letter of an Indian script takes three. */
const MAX_LETTERS = 50

/** What a folder, another system or an address reads as something else, and what can't be seen. */
const NOT_IN_A_NAME = /[\\/:*?"<>|%#\p{Cc}\p{Cf}]+/gu

/** Without what no file name may have, and never a hidden file. */
function asFileName(text: string): string {
  const clean = text.replace(NOT_IN_A_NAME, ' ').replace(/\s+/g, ' ').trim()
  return [...clean]
    .slice(0, MAX_LETTERS)
    .join('')
    .replace(/^[. ]+|[. ]+$/g, '')
}

interface NamedReceipt {
  kind: ReceiptKind
  /** What a PDF was called when it was chosen. */
  ownName: string | null
  merchantName: string | null
  date: Date | null
}

/** What a receipt is called for another app: "Receipt Kaveri Electronics 12 Dec 2026.jpg", or a PDF's own name. */
export function receiptFileName({ kind, ownName, merchantName, date }: NamedReceipt): string {
  const own = ownName === null ? '' : asFileName(ownName.replace(/\.pdf$/i, ''))
  if (own) return own + ENDINGS[kind]
  const merchant = merchantName === null || merchantName === UNKNOWN_MERCHANT ? '' : asFileName(merchantName)
  const words = ['Receipt', merchant, date === null ? '' : formatDayMonthYear(date)]
  return words.filter(Boolean).join(' ') + ENDINGS[kind]
}
