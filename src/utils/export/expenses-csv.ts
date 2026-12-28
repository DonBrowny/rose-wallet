import type { TransactionSource, TransactionType } from '@/db/schema'

/** One transaction to export: what the CSV holds of it, and no message text. */
export interface ExportRow {
  occurredAt: Date
  merchantName: string | null
  categoryName: string | null
  amount: number
  type: TransactionType
  source: TransactionSource
  bank: string | null
  /** Last 4 digits. */
  account: string | null
}

export const CSV_HEADER = ['Date', 'Time', 'Merchant', 'Category', 'Amount', 'Type', 'Source', 'Bank', 'Account']

const TYPE_LABELS: Record<TransactionType, string> = { debit: 'Expense', credit: 'Money in' }

const SOURCE_LABELS: Record<TransactionSource, string> = {
  sms: 'SMS',
  manual: 'Typed',
  statement: 'Statement',
  email: 'Email',
  screenshot: 'Screenshot',
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** 2026-12-21, in the phone's time zone. */
export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 14:09, in the phone's time zone. */
export function isoTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 1234.5, never 1,234.50 or 1.2345e3: a number every spreadsheet reads. Paise kept, float noise dropped. */
export function plainAmount(amount: number): string {
  return String(Math.round(amount * 100) / 100)
}

/**
 * A text cell. A spreadsheet runs a cell that starts with = + - or @ as a formula, and a merchant name comes from
 * an SMS anyone can send, so such a cell gets a leading apostrophe. Commas, quotes and line breaks are kept,
 * inside quotes, with quotes doubled (RFC 4180).
 */
export function csvText(value: string | null | undefined): string {
  if (!value) return ''
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

function csvRow(row: ExportRow): string {
  return [
    isoDate(row.occurredAt),
    isoTime(row.occurredAt),
    csvText(row.merchantName),
    csvText(row.categoryName ?? 'Uncategorized'),
    plainAmount(row.amount),
    TYPE_LABELS[row.type],
    SOURCE_LABELS[row.source],
    csvText(row.bank?.trim()),
    // XX first, as the app shows it, so a spreadsheet keeps the leading zero of 0042.
    csvText(row.account?.trim() ? `XX${row.account.trim()}` : null),
  ].join(',')
}

/**
 * The CSV file: a header and one row per transaction, in the order given. It starts with a byte order mark so
 * Excel reads ₹ and names in other scripts as UTF-8, and ends lines with CRLF.
 */
export function expensesCsv(rows: readonly ExportRow[]): string {
  return `\uFEFF${[CSV_HEADER.join(','), ...rows.map(csvRow)].join('\r\n')}\r\n`
}

/** rose-wallet-expenses-2026-12-21.csv */
export function exportFileName(now: Date): string {
  return `rose-wallet-expenses-${isoDate(now)}.csv`
}
