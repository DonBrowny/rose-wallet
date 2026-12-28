// After .maestro/screens/history-export-seeded.yaml (#111) on the csv-export seed: the app left one CSV in its cache,
// and it holds one row per transaction the database counts (money in too, no deleted expense, no transfer), with
// every name whole.
//   pnpm test:screens history-export-seeded
//   pnpm device:data check csv-export
import type { DatabaseSync } from 'node:sqlite'
import { parseCsv } from '@/test-utils/parse-csv'
import { expectEqual, expectNone, type Check, type DeviceFiles } from '../check-runner'
import { EXPORTED_ROWS, NOT_EXPORTED_MERCHANTS, QUOTED_CATEGORY, QUOTED_MERCHANTS } from '../seeds/csv-export'

export const EXPORTS_FOLDER = 'cache/exports'

const HEADER = ['Date', 'Time', 'Merchant', 'Category', 'Amount', 'Type', 'Source', 'Bank', 'Account']
const TYPES: Record<string, string> = { debit: 'Expense', credit: 'Money in' }
const SOURCES: Record<string, string> = {
  sms: 'SMS',
  manual: 'Typed',
  statement: 'Statement',
  email: 'Email',
  screenshot: 'Screenshot',
}

interface Row {
  occurred_at: number
  merchant: string | null
  category: string | null
  amount: number
  type: string
  source: string
  bank: string | null
  account: string | null
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** A line feed outside quotes without a carriage return before it. A quoted name may hold a bare one. */
function hasBareLineFeed(text: string): boolean {
  const outsideQuotes = text.split('"').filter((_, index) => index % 2 === 0)
  return outsideQuotes.some((part) => /(^|[^\r])\n/.test(part))
}

/** What the file should say for each row the database counts, worked out from the tables, oldest first. */
function expectedRows(db: DatabaseSync): string[][] {
  const rows = db
    .prepare(
      `SELECT t.occurred_at, m.name AS merchant, c.name AS category, t.amount, t.type, t.source,
         coalesce(t.bank, s.bank) AS bank, coalesce(t.account, s.account) AS account
       FROM transactions t
       LEFT JOIN merchants m ON m.id = t.merchant_id
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN statement_imports s ON t.source = 'statement' AND s.id = t.source_id
       WHERE t.deleted_at IS NULL AND t.is_transfer = 0
       ORDER BY t.occurred_at, t.id`
    )
    .all() as unknown as Row[]
  return rows.map((row) => {
    const at = new Date(row.occurred_at * 1000)
    return [
      `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
      `${pad(at.getHours())}:${pad(at.getMinutes())}`,
      row.merchant ?? '',
      row.category ?? 'Uncategorized',
      String(row.amount),
      TYPES[row.type],
      SOURCES[row.source],
      row.bank ?? '',
      row.account ? `XX${row.account}` : '',
    ]
  })
}

export const csvExport: Check = {
  name: 'csv-export',
  description: 'After history-export-seeded: one CSV in the cache, a row per counted transaction, names whole.',
  setup: 'load csv-export, then run history-export-seeded.yaml',
  files: [EXPORTS_FOLDER],
  run: (db: DatabaseSync, files: DeviceFiles) => {
    const names = Object.keys(files)
    const text = files[names[0]]?.toString('utf8') ?? ''
    const [header, ...rows] = parseCsv(text)
    const merchants = rows.map((cells) => cells[2])

    return [
      expectNone(
        'one file, named after its day',
        names.length === 1 && /\/rose-wallet-expenses-\d{4}-\d{2}-\d{2}\.csv$/.test(names[0])
          ? []
          : [`files: ${JSON.stringify(names)}`]
      ),
      expectNone('starts with a byte order mark', text.startsWith('\uFEFF') ? [] : ['no byte order mark']),
      expectNone('every line ends with CRLF', text.endsWith('\r\n') && !hasBareLineFeed(text) ? [] : ['a bare LF']),
      expectEqual('the header', header, HEADER),
      expectEqual('one row per counted transaction', rows.length, EXPORTED_ROWS),
      expectEqual('each row as the database has it', rows, expectedRows(db)),
      expectNone(
        'names with commas, quotes and line breaks are whole',
        [
          ...QUOTED_MERCHANTS.filter((name) => !merchants.includes(name)),
          ...(rows.some((cells) => cells[3] === QUOTED_CATEGORY) ? [] : [QUOTED_CATEGORY]),
        ].map((name) => `missing: ${JSON.stringify(name)}`)
      ),
      expectNone(
        'no deleted expense and no transfer',
        NOT_EXPORTED_MERCHANTS.filter((name) => merchants.includes(name)).map((name) => `exported: ${name}`)
      ),
    ]
  },
}
